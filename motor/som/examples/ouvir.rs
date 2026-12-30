//! Mostra o que está tocando e aceita comandos, um por linha (dá para mandar um arquivo na entrada).
//!   cargo run -p som --example ouvir
use base::*;
use std::{io::BufRead, sync::mpsc::{Sender, channel}, time::{Duration, Instant}};

const HELP: &str = "tocar | proxima | anterior | buscar SEGUNDOS | volume 0-100 | aleatorio on/off | repetir off/lista/faixa | endereco spotify:… | frente | apps | escolher ID/auto | estado | capa ARQUIVO | esperar SEGUNDOS | sair";
enum In { News, Line(String) }

fn main() {
    let (tx, rx) = channel(); let (news, start) = (tx.clone(), Instant::now());
    let players = som::Players::start(std::sync::Arc::new(move || { let _ = news.send(In::News); }));
    println!("{HELP}");
    std::thread::spawn(move || read(tx));
    let show = |p: &som::Players| {
        let n = p.now(); let pos = n.position();
        let t = n.track.as_ref().map_or("nada".into(), |t| format!("{} | {} | {} | {}/{} s | capa {} | {:?}", t.title, t.artist, t.album, pos as f32 / 1000.0, t.duration_ms as f32 / 1000.0,
            match &t.art { Art::None => "sem".into(), Art::Url(u) => u.clone(), Art::File(f) => f.display().to_string(), Art::Bytes(b) => format!("{} KB", b.len() / 1024) }, t.key));
        println!("{:7.2} [{}{}] {} {t} | vol {:?} | aleat {:?} | repet {:?} | busca {}", start.elapsed().as_secs_f32(), n.app, if p.closed() { ", fechado" } else { "" },
            if n.playing { "TOCANDO" } else { "parado" }, n.volume, n.shuffle, n.repeat, n.can_seek);
    };
    show(&players);
    for i in rx {
        let In::Line(l) = i else { show(&players); continue };
        let (c, a) = l.trim().split_once(' ').unwrap_or((l.trim(), "")); let a = a.trim();
        println!("{:7.2} > {l}", start.elapsed().as_secs_f32());
        let send = |c| { players.send(c); show(&players); };
        match c {
            "tocar" => send(Command::PlayPause), "proxima" => send(Command::Next), "anterior" => send(Command::Previous), "frente" => send(Command::Open),
            "buscar" => send(Command::Seek((a.parse::<f32>().unwrap_or(0.0) * 1000.0) as u64)),
            // "volume 10 90": arrasta de um ao outro
            "volume" => { let v: Vec<u8> = a.split(' ').filter_map(|x| x.parse().ok()).collect(); match v[..] { [a, b] => { for n in a..b { players.send(Command::Volume(n)); } send(Command::Volume(b)) } [a] => send(Command::Volume(a)), _ => {} } }
            "aleatorio" => send(Command::Shuffle(a == "on")),
            "repetir" => send(Command::Repeat(match a { "lista" => Repeat::All, "faixa" => Repeat::One, _ => Repeat::Off })),
            "endereco" => send(Command::Play(a.into())),
            "apps" => for s in players.sources() { println!("        {} = {}", s.id, s.name); },
            "escolher" => { players.choose((a != "auto").then(|| a.into())); show(&players); }
            "estado" => show(&players),
            "capa" => if let Some(Track { art: Art::Bytes(b), .. }) = players.now().track { println!("        {:?}", std::fs::write(a, &b)); },
            "sair" => break,
            "" => {}
            _ => println!("{HELP}"),
        }
    }
}

fn read(tx: Sender<In>) {
    for l in std::io::stdin().lock().lines().map_while(Result::ok) {
        if let Some(s) = l.trim().strip_prefix("esperar ") { std::thread::sleep(Duration::from_secs_f32(s.parse().unwrap_or(1.0))); continue; }
        if tx.send(In::Line(l)).is_err() { return; }
    }
}
