//! macOS: Spotify e Apple Music, pelos eventos que os próprios apps oferecem (`osascript`). Só pergunta a quem já está aberto.
//! Na primeira vez o sistema pede permissão de Automação para cada app.
use crate::{core::{Act, Reading}, worker::{Again, Change, Msg, System}};
use base::*;
use std::{hash::{DefaultHasher, Hash, Hasher}, io::Read, path::PathBuf, process::{Command as Run, Stdio}, sync::mpsc::Sender, time::{Duration, Instant}};

const SPOTIFY: &str = "com.spotify.client";
const MUSIC: &str = "com.apple.Music";
/// Separa os campos: não aparece em título nenhum.
const SEP: char = '\u{1f}';

const READ_SPOTIFY: &str = r#"tell application id "com.spotify.client"
if player state is stopped then return ""
set u to character id 31
set t to current track
set r to "off"
if repeating then set r to "all"
return (player state as text) & u & (id of t) & u & (name of t) & u & (artist of t) & u & (album of t) & u & ((duration of t) as integer) & u & ((player position * 1000) as integer) & u & (sound volume as integer) & u & (shuffling as text) & u & r & u & (artwork url of t)
end tell"#;
const READ_MUSIC: &str = r#"tell application id "com.apple.Music"
if player state is stopped then return ""
set u to character id 31
set t to current track
return (player state as text) & u & (persistent ID of t) & u & (name of t) & u & (artist of t) & u & (album of t) & u & ((duration of t) * 1000 as integer) & u & ((player position * 1000) as integer) & u & (sound volume as integer) & u & (shuffle enabled as text) & u & (song repeat as text) & u & ""
end tell"#;

pub struct Real { tx: Sender<Msg>, /// Faixa do Música e o arquivo da capa dela.
    cover: Option<(String, Option<PathBuf>)> }

/// Roda e devolve o que saiu. Um app travado não segura a linha do som: passou do tempo, desiste.
fn run(exe: &str, args: &[&str]) -> Option<String> {
    let mut p = Run::new(exe).args(args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().ok()?;
    let mut out = p.stdout.take()?;
    let reader = std::thread::spawn(move || { let mut s = Vec::new(); let _ = out.read_to_end(&mut s); String::from_utf8_lossy(&s).into_owned() });
    // folga para a pessoa responder ao pedido de permissão na primeira vez
    let until = Instant::now() + Duration::from_secs(20);
    loop {
        match p.try_wait() {
            Ok(Some(s)) => { let t = reader.join().ok()?; return s.success().then(|| t.trim_end_matches(['\n', '\r']).to_string()); }
            Ok(None) if Instant::now() < until => std::thread::sleep(Duration::from_millis(8)),
            _ => { let _ = p.kill(); let _ = p.wait(); return None; }
        }
    }
}
fn script(s: &str) -> Option<String> { run("/usr/bin/osascript", &["-e", s]) }
fn open(process: &str) -> bool { run("/usr/bin/pgrep", &["-x", process]).is_some_and(|s| !s.is_empty()) }

/// A linha que o script devolve vira uma leitura. `None`: parado, ou o app não respondeu.
pub fn parse(id: &str, line: &str, at: Instant) -> Option<Reading> {
    let f: Vec<&str> = line.split(SEP).collect();
    let [state, key, title, artist, album, duration, position, volume, shuffle, repeat, art] = f[..] else { return None };
    if title.is_empty() { return None; }
    let spotify = id == SPOTIFY;
    let number = |s: &str| s.trim().replace(',', ".").parse::<f64>().ok().filter(|v| *v >= 0.0).unwrap_or(0.0) as u64;
    Some(Reading { id: id.into(), launch: id.into(), video: false, play: Playback {
        track: Some(Track {
            key: if spotify { crate::apps::track_uri(key).unwrap_or_else(|| key.into()) } else { format!("am:{key}:{title}") },
            title: title.into(), artist: artist.into(), album: album.into(),
            art: if art.starts_with("https://") { Art::Url(art.into()) } else { Art::None }, duration_ms: number(duration),
        }),
        playing: state == "playing", position_ms: number(position), at, volume: Some(number(volume).min(100) as u8), shuffle: Some(shuffle == "true"),
        repeat: Some(match repeat { "all" => Repeat::All, "one" => Repeat::One, _ => Repeat::Off }),
        can_seek: true, app: if spotify { "Spotify" } else { "Apple Music" }.into(), spotify,
    } })
}

/// O comando no idioma de cada app. Só números e endereços já conferidos entram no texto.
pub fn phrase(id: &str, act: &Act) -> Option<String> {
    let spotify = id == SPOTIFY;
    let what = match act {
        Act::Play => "play".into(), Act::Pause => "pause".into(), Act::Next => "next track".into(), Act::Previous => "previous track".into(),
        Act::Seek(ms) => format!("set player position to {}.{:03}", ms / 1000, ms % 1000),
        Act::Volume(v) => format!("set sound volume to {}", v.min(&100)),
        Act::Shuffle(on) => format!("set {} to {on}", if spotify { "shuffling" } else { "shuffle enabled" }),
        // o Spotify do Mac só sabe repetir a lista: depois dela, desliga
        Act::Repeat(m) if spotify => format!("set repeating to {}", *m == Repeat::All),
        Act::Repeat(m) => format!("set song repeat to {}", match m { Repeat::Off => "off", Repeat::All => "all", Repeat::One => "one" }),
        Act::Uri(u) if spotify && crate::apps::is_uri(u) => format!("play track \"{u}\""),
        Act::Uri(_) => return None,
        Act::Open => "activate".into(),
    };
    Some(format!("tell application id \"{id}\" to {what}"))
}

impl Real {
    /// O Música entrega a capa como imagem: vai para um arquivo, uma vez por faixa.
    fn music_cover(&mut self, key: &str) -> Option<PathBuf> {
        if let Some((k, f)) = &self.cover && k == key { return f.clone(); }
        let mut h = DefaultHasher::new();
        key.hash(&mut h);
        let old = self.cover.take().and_then(|c| c.1);
        let file = std::env::temp_dir().join(format!("palco-capa-{:016x}", h.finish()));
        let path = file.to_string_lossy().replace(['"', '\\'], "");
        let s = format!("tell application id \"{MUSIC}\"\nif (count of artworks of current track) is 0 then return \"\"\nset d to raw data of artwork 1 of current track\nend tell\nset f to open for access POSIX file \"{path}\" with write permission\nset eof f to 0\nwrite d to f\nclose access f\nreturn \"ok\"");
        let found = script(&s).is_some_and(|o| o == "ok").then_some(file);
        if let Some(o) = old.filter(|o| Some(o) != found.as_ref()) { let _ = std::fs::remove_file(o); }
        self.cover = Some((key.into(), found.clone()));
        found
    }
}

impl System for Real {
    fn start(tx: Sender<Msg>) -> Option<Self> { Some(Self { tx, cover: None }) }
    fn read(&mut self, _: &Msg, again: &mut Again) -> Vec<Change> {
        let (mut out, mut ids, mut playing) = (vec![], vec![], false);
        for (id, process, s) in [(SPOTIFY, "Spotify", READ_SPOTIFY), (MUSIC, "Music", READ_MUSIC)] {
            if !open(process) { continue; }
            ids.push(id.to_string());
            let before = Instant::now();
            let Some(line) = script(s) else { continue };
            // a posição foi lida mais ou menos no meio do caminho
            let Some(mut r) = parse(id, &line, before + before.elapsed() / 2) else { continue };
            if id == MUSIC && let Some(t) = &mut r.play.track && let Some(f) = self.music_cover(&t.key) { t.art = Art::File(f); }
            playing |= r.play.playing;
            out.push(Change::Open(r));
        }
        out.push(Change::Only(ids));
        again.push((Duration::from_millis(if playing { 900 } else { 1800 }), Msg::List));
        out
    }
    fn act(&mut self, id: &str, act: &Act) {
        if let Some(s) = phrase(id, act) { let _ = script(&s); }
        let _ = self.tx.send(Msg::List);
    }
    fn launch(&mut self, id: Option<&str>, _: &str, act: &Act) {
        let id = id.filter(|i| [SPOTIFY, MUSIC].contains(i)).unwrap_or(SPOTIFY);
        let front = *act == Act::Open;
        // `-g`: abre sem roubar a frente
        let _ = if front { run("/usr/bin/open", &["-b", id]) } else { run("/usr/bin/open", &["-g", "-b", id]) };
        let _ = self.tx.send(Msg::List);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn line(f: [&str; 11]) -> String { f.join("\u{1f}") }
    #[test]
    fn reads_spotify() {
        let r = parse(SPOTIFY, &line(["playing", "spotify:track:abc123", "Canção", "Fulana", "Disco", "201000", "4500", "63", "true", "all", "https://i.scdn.co/image/x"]), Instant::now()).unwrap();
        let t = r.play.track.unwrap();
        assert_eq!((t.key.as_str(), t.title.as_str(), t.duration_ms, r.play.position_ms, r.play.volume, r.play.shuffle, r.play.repeat), ("spotify:track:abc123", "Canção", 201000, 4500, Some(63), Some(true), Some(Repeat::All)));
        assert!(r.play.playing && r.play.spotify && t.art == Art::Url("https://i.scdn.co/image/x".into()));
    }
    #[test]
    fn stopped_or_odd_is_none() { for l in ["", "playing", &line(["paused", "", "", "", "", "", "", "", "", "", ""])] { assert!(parse(MUSIC, l, Instant::now()).is_none()); } }
    /// Compila sem rodar: pega erro de gramática e termo que o app não conhece.
    #[cfg(target_os = "macos")]
    fn compiles(id: &str, read: &str) {
        let out = std::env::temp_dir().join(format!("palco-teste-{id}.scpt"));
        let acts = [Act::Play, Act::Pause, Act::Next, Act::Previous, Act::Seek(61005), Act::Volume(40), Act::Shuffle(true), Act::Repeat(Repeat::All), Act::Repeat(Repeat::Off), Act::Open, Act::Uri("spotify:track:4uLU6hMCjMI75M1A2tKUQC".into())];
        for s in std::iter::once(read.to_string()).chain(acts.iter().filter_map(|a| phrase(id, a))) {
            let r = Run::new("/usr/bin/osacompile").arg("-o").arg(&out).args(["-e", &s]).output().unwrap();
            assert!(r.status.success(), "{s}\n{}", String::from_utf8_lossy(&r.stderr));
        }
        let _ = std::fs::remove_file(out);
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn music_scripts_compile() { compiles(MUSIC, READ_MUSIC); }
    #[cfg(target_os = "macos")]
    #[test]
    #[ignore = "precisa do Spotify instalado"]
    fn spotify_scripts_compile() { compiles(SPOTIFY, READ_SPOTIFY); }
    #[test]
    fn phrases() {
        assert_eq!(phrase(SPOTIFY, &Act::Seek(61005)).unwrap(), "tell application id \"com.spotify.client\" to set player position to 61.005");
        assert_eq!(phrase(MUSIC, &Act::Repeat(Repeat::One)).unwrap(), "tell application id \"com.apple.Music\" to set song repeat to one");
        assert!(phrase(SPOTIFY, &Act::Uri("spotify:track:x\" to quit".into())).is_none() && phrase(MUSIC, &Act::Uri("spotify:track:x".into())).is_none());
    }
}
