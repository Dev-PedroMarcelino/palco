// sem a janela preta do terminal no Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! O lado de dentro do Palco: junta a música (`som`), a internet (`nuvem`) e o ouvido (`ouvido`) e conta tudo para a tela.
use base::*;
use nuvem::{Cloud, Login};
use ouvido::Ouvido;
use serde::Serialize;
use serde_json::{Value, json};
use som::Players;
use std::{sync::{Arc, Mutex, MutexGuard, PoisonError, mpsc::{RecvTimeoutError, channel}}, time::{Duration, Instant}};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, ipc::{Channel, Response}};

/// Lado maior da capa que vai para a cena.
const CAPA: u32 = 640;

struct Central {
    som: Players,
    nuvem: Arc<Cloud>,
    ouvido: Mutex<Option<Ouvido>>,
    escolhida: Mutex<Option<String>>,
    /// Última capa já em JPEG, para não refazer a cada pedido.
    capa: Mutex<Option<(String, Art, Vec<u8>)>>,
    /// Capa de reserva: a faixa e o endereço que a busca achou.
    reserva: Mutex<Option<(String, Art)>>,
}

fn trava<T>(m: &Mutex<T>) -> MutexGuard<'_, T> { m.lock().unwrap_or_else(PoisonError::into_inner) }

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct Musica {
    chave: String,
    titulo: String,
    artista: String,
    album: String,
    duracao: u64,
    posicao: u64,
    tocando: bool,
    volume: Option<u8>,
    aleatorio: Option<bool>,
    repetir: Option<&'static str>,
    pode_pular: bool,
    app: String,
    fechado: bool,
}

fn musica(p: &Playback, fechado: bool) -> Option<Musica> {
    let t = p.track.as_ref()?;
    Some(Musica {
        chave: t.key.clone(), titulo: t.title.clone(), artista: t.artist.clone(), album: t.album.clone(), duracao: t.duration_ms, posicao: p.position(),
        tocando: p.playing, volume: p.volume, aleatorio: p.shuffle,
        repetir: p.repeat.map(|r| match r { Repeat::Off => "nao", Repeat::All => "lista", Repeat::One => "uma" }),
        pode_pular: p.can_seek, app: p.app.clone(), fechado,
    })
}

/// Vale avisar a tela? A posição só conta quando pula: entre avisos, ela anda sozinha lá.
fn mudou(a: &Option<Musica>, em: Instant, b: &Option<Musica>) -> bool {
    let (Some(a), Some(b)) = (a, b) else { return a.is_some() != b.is_some() };
    let esperada = a.posicao + if a.tocando { em.elapsed().as_millis() as u64 } else { 0 };
    let mut c = a.clone();
    c.posicao = b.posicao;
    c != *b || esperada.abs_diff(b.posicao) > 700
}

impl Central {
    fn agora(&self) -> Option<Musica> { musica(&self.som.now(), self.som.closed()) }
    fn faixa(&self, chave: &str) -> Option<Track> { self.som.now().track.filter(|t| t.key == chave) }
}

fn pedido<T, U: Serialize>(l: Load<T>, f: impl FnOnce(T) -> U) -> Value {
    match l {
        Load::Loading => json!({ "estado": "vindo" }),
        Load::Ready(v) => json!({ "estado": "pronto", "dado": f(v) }),
        Load::Failed(m) => json!({ "estado": "falhou", "motivo": m }),
    }
}
fn itens(l: Vec<Item>) -> Vec<Value> {
    l.into_iter().map(|i| json!({
        "uri": i.uri, "titulo": i.title, "sub": i.subtitle, "duracao": i.duration_ms,
        "capa": match i.art { Art::Url(u) if u.starts_with("https://") => Some(u), _ => None },
        "tipo": match i.kind { Kind::Track => "musica", Kind::Playlist => "playlist", Kind::Album => "album", Kind::Artist => "artista" },
    })).collect()
}

type C<'a> = State<'a, Arc<Central>>;

#[tauri::command]
fn agora(c: C) -> Option<Musica> { c.agora() }

/// A capa da faixa em JPEG. Vazio: ainda não chegou.
#[tauri::command(async)]
fn capa(c: C, chave: String) -> Response {
    let Some(t) = c.faixa(&chave) else { return Response::new(vec![]) };
    let art = if t.art == Art::None { trava(&c.reserva).as_ref().filter(|r| r.0 == chave).map_or(Art::None, |r| r.1.clone()) } else { t.art };
    if let Some((k, a, b)) = &*trava(&c.capa) && *k == chave && *a == art { return Response::new(b.clone()); }
    let Some(p) = c.nuvem.cover(&art, CAPA) else { return Response::new(vec![]) };
    let mut b = std::io::Cursor::new(Vec::new());
    let rgb = image::DynamicImage::ImageRgba8((*p).clone()).to_rgb8();
    if image::codecs::jpeg::JpegEncoder::new_with_quality(&mut b, 92).encode_image(&rgb).is_err() { return Response::new(vec![]); }
    let b = b.into_inner();
    *trava(&c.capa) = Some((chave, art, b.clone()));
    Response::new(b)
}

#[tauri::command(async)]
fn letra(c: C, chave: String) -> Value {
    let Some(t) = c.faixa(&chave) else { return json!({ "estado": "vindo" }) };
    pedido(c.nuvem.lyrics(&t), |v| v.into_iter().map(|v| json!({ "em": v.at_ms, "texto": v.text })).collect::<Vec<_>>())
}

/// Espera a internet: roda fora da linha da janela.
#[tauri::command(async)]
fn genero(c: C, app: AppHandle, titulo: String, artista: String) -> Option<String> {
    let s = c.nuvem.style(&titulo, &artista);
    // o app não trouxe capa (acontece com navegadores e no Apple Music): serve a que a busca achou
    if let (Some(u), Some(t)) = (s.cover, c.som.now().track) && t.art == Art::None && t.title == titulo && t.artist == artista {
        *trava(&c.reserva) = Some((t.key, Art::Url(u)));
        let _ = app.emit("chegou", ());
    }
    s.genre
}

#[tauri::command]
fn comando(c: C, acao: String, valor: Value) {
    let n = valor.as_f64().unwrap_or(0.0).max(0.0);
    let cmd = match acao.as_str() {
        "tocar" => Command::PlayPause,
        "proxima" => Command::Next,
        "anterior" => Command::Previous,
        "ir" => Command::Seek(n as u64),
        "volume" => Command::Volume(n.min(100.0) as u8),
        "aleatorio" => Command::Shuffle(valor.as_bool().unwrap_or(false)),
        "repetir" => Command::Repeat(match valor.as_str() { Some("lista") => Repeat::All, Some("uma") => Repeat::One, _ => Repeat::Off }),
        "abrir" => Command::Open,
        _ => return,
    };
    if matches!(cmd, Command::PlayPause | Command::Next | Command::Previous) { c.nuvem.cancel_jump(); }
    c.som.send(cmd);
}

#[tauri::command]
fn fontes(c: C) -> Value {
    json!({ "itens": c.som.sources().into_iter().map(|s| json!({ "id": s.id, "nome": s.name })).collect::<Vec<_>>(), "escolhida": *trava(&c.escolhida) })
}
#[tauri::command]
fn escolhe(c: C, id: Option<String>) {
    c.nuvem.set_pref("fonte", id.as_deref().unwrap_or(""));
    *trava(&c.escolhida) = id.clone();
    c.som.choose(id);
}

#[tauri::command]
fn conta(c: C) -> Value {
    let (estado, motivo) = match c.nuvem.login() { Login::Off => ("fora", None), Login::Waiting => ("esperando", None), Login::On => ("dentro", None), Login::Failed(m) => ("falhou", Some(m)) };
    json!({ "estado": estado, "motivo": motivo, "retorno": c.nuvem.redirect(), "cliente": c.nuvem.pref("clientID").unwrap_or_default() })
}
#[tauri::command]
fn conecta(c: C, cliente: String) { c.nuvem.connect(cliente.trim()) }
#[tauri::command]
fn desconecta(c: C) { c.nuvem.disconnect() }

#[tauri::command(async)]
fn lista(c: C, tipo: String, arg: String) -> Value {
    let l = match tipo.as_str() {
        "fila" => c.nuvem.queue(),
        "playlists" => c.nuvem.playlists(),
        "faixas" => c.nuvem.tracks(&arg),
        "busca" => c.nuvem.search(&arg),
        _ => Load::Ready(c.nuvem.recents()),
    };
    pedido(l, itens)
}
#[tauri::command]
fn toca(c: C, uri: String, contexto: String) { c.nuvem.play(&uri, &contexto) }
#[tauri::command]
fn toca_da_fila(c: C, n: usize) { c.nuvem.play_from_queue(n) }
#[tauri::command]
fn enfileira(c: C, uri: String) { c.nuvem.enqueue(&uri) }

#[tauri::command(async)]
fn ouvir(c: C, liga: bool, canal: Channel<Response>) {
    // solta o de antes primeiro: dois ao mesmo tempo mandariam em dobro
    let mut o = trava(&c.ouvido);
    *o = None;
    if liga { *o = Some(Ouvido::liga(move |q| { let _ = canal.send(Response::new(q.to_vec())); })); }
}

/// Só o painel do Spotify: a tela não escolhe endereço nenhum além dele.
#[tauri::command]
fn abre_site(url: String) { if url == "https://developer.spotify.com/dashboard" { nuvem::browse(&url); } }

fn main() {
    idioma::choose("pt");
    let app = tauri::Builder::default()
        .setup(|app| {
            let (tx, rx) = channel::<()>();
            let avisa = move |tx: std::sync::mpsc::Sender<()>| -> Notify { let tx = Mutex::new(tx); Arc::new(move || { let _ = trava(&tx).send(()); }) };
            let central = Arc::new(Central {
                som: Players::start(avisa(tx.clone())), nuvem: Arc::new(Cloud::start(avisa(tx))),
                ouvido: Mutex::default(), escolhida: Mutex::default(), capa: Mutex::default(), reserva: Mutex::default(),
            });
            if let Some(f) = central.nuvem.pref("fonte").filter(|f| !f.is_empty()) { *trava(&central.escolhida) = Some(f.clone()); central.som.choose(Some(f)); }
            app.manage(central.clone());
            let (h, fraca) = (app.handle().clone(), Arc::downgrade(&central));
            drop(central);
            std::thread::Builder::new().name("palco-avisos".into()).spawn(move || {
                let (mut antes, mut em, mut chave) = (None, Instant::now(), String::new());
                loop {
                    match rx.recv_timeout(Duration::from_secs(5)) { Ok(()) | Err(RecvTimeoutError::Timeout) => {} Err(_) => return }
                    // o que chega junto vira um aviso só
                    std::thread::sleep(Duration::from_millis(25));
                    while rx.try_recv().is_ok() {}
                    let Some(c) = fraca.upgrade() else { return };
                    let p = c.som.now();
                    c.nuvem.note(&p);
                    let m = musica(&p, c.som.closed());
                    if mudou(&antes, em, &m) {
                        let nova = m.as_ref().map(|m| m.chave.clone()).unwrap_or_default();
                        if nova != chave { chave = nova; c.nuvem.refresh_queue(); }
                        let _ = h.emit("musica", &m);
                        (antes, em) = (m, Instant::now());
                    }
                    if let Some(a) = c.nuvem.notice() { let _ = h.emit("aviso", a); }
                    let _ = h.emit("chegou", ());
                }
            })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![agora, capa, letra, genero, comando, fontes, escolhe, conta, conecta, desconecta, lista, toca, toca_da_fila, enfileira, ouvir, abre_site])
        .build(tauri::generate_context!());
    match app {
        Ok(a) => a.run(|h, e| if let RunEvent::Exit = e { if let Some(c) = h.try_state::<Arc<Central>>() { trava(&c.ouvido).take(); } }),
        Err(e) => { eprintln!("Palco não abriu: {e}"); std::process::exit(1); }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn m(posicao: u64, tocando: bool) -> Option<Musica> {
        Some(Musica { chave: "a".into(), titulo: "t".into(), artista: "b".into(), album: "".into(), duracao: 1000, posicao, tocando, volume: None, aleatorio: None, repetir: None, pode_pular: true, app: "".into(), fechado: false })
    }
    #[test]
    fn only_real_news_reach_the_screen() {
        let em = Instant::now();
        assert!(!mudou(&None, em, &None) && mudou(&None, em, &m(0, true)) && mudou(&m(0, true), em, &None));
        assert!(!mudou(&m(5000, true), em, &m(5100, true)));
        assert!(mudou(&m(5000, true), em, &m(9000, true)) && mudou(&m(5000, true), em, &m(5000, false)));
    }
    #[test]
    fn json_matches_the_screen() {
        let v = serde_json::to_value(m(1, true)).unwrap();
        for k in ["chave", "titulo", "podePular", "aleatorio", "repetir", "fechado"] { assert!(v.get(k).is_some(), "{k}"); }
        assert_eq!(pedido(Load::<u8>::Loading, |x| x)["estado"], "vindo");
    }
}
