//! O que se sabe de cada app pelo nome que ele usa no sistema.

#[derive(Clone, Debug, PartialEq)]
pub struct About { pub name: String, /// Navegador ou vídeo: não ganha de um app de música.
    pub video: bool, pub spotify: bool }

/// `id`: o AppUserModelID no Windows ou o nome no D-Bus no Linux. `title`: o nome que o próprio app dá, se der.
pub fn about(id: &str, title: &str) -> About {
    let low = id.to_lowercase();
    let make = |name: &str, video, spotify| About { name: name.into(), video, spotify };
    // sites instalados como app, pelo Chrome e pelo Edge
    if low.contains("cinhimbnkkaeohfg") || low.starts_with("music.youtube.com") { return make("YouTube Music", false, false); }
    for (part, name) in [("spotifast", "Spotifast"), ("spotify", "Spotify")] { if low.contains(part) { return make(name, false, true); } }
    for (part, name) in [("applemusic", "Apple Music"), ("itunes", "iTunes"), ("zunemusic", "Media Player"), ("amazonmusic", "Amazon Music"), ("tidal", "TIDAL"),
        ("deezer", "Deezer"), ("foobar2000", "foobar2000"), ("musicbee", "MusicBee"), ("aimp", "AIMP"), ("winamp", "Winamp"), ("youtube-music", "YouTube Music")] {
        if low.contains(part) { return make(name, false, false); }
    }
    for (start, name) in [("chrome", "Chrome"), ("google-chrome", "Chrome"), ("chromium", "Chromium"), ("msedge", "Edge"), ("microsoft-edge", "Edge"), ("firefox", "Firefox"),
        ("308046b0af4a39cb", "Firefox"), ("librewolf", "LibreWolf"), ("brave", "Brave"), ("opera", "Opera"), ("vivaldi", "Vivaldi"), ("zen.", "Zen"), ("arc.", "Arc"),
        ("epiphany", "Epiphany"), ("plasma-browser-integration", "Navegador"), ("kdeconnect", "KDE Connect"), ("vlc", "VLC"), ("mpv", "mpv"), ("celluloid", "Celluloid"),
        ("totem", "Totem"), ("haruna", "Haruna"), ("microsoft.zunevideo", "Filmes e TV"), ("4df9e0f8.netflix", "Netflix")] {
        if low.starts_with(start) || format!("{low}.") == start { return make(name, true, false); }
    }
    let stem = stem(id);
    let mut name = if title.trim().is_empty() { stem.rsplit('.').next().unwrap_or(&stem).to_string() } else { title.trim().to_string() };
    if let Some(c) = name.chars().next() { name.replace_range(..c.len_utf8(), &c.to_uppercase().to_string()); }
    make(&name, false, false)
}

/// "C:\…\Spotify.exe" → "Spotify"; "Editora.App_abc!App" → "Editora.App".
pub fn stem(id: &str) -> String {
    let s = id.split('!').next().unwrap_or(id);
    let s = s.rsplit(['\\', '/']).next().unwrap_or(s);
    let s = if id.contains('!') { s.split('_').next().unwrap_or(s) } else { s };
    match s.len().checked_sub(4) { Some(n) if s.is_char_boundary(n) && s[n..].eq_ignore_ascii_case(".exe") => s[..n].into(), _ => s.into() }
}

/// Só deixa passar um endereço `spotify:` de verdade: ele vai parar na linha de comando de outro app.
pub fn is_uri(s: &str) -> bool {
    s.len() < 300 && s.strip_prefix("spotify:").is_some_and(|r| !r.is_empty() && r.chars().all(|c| c.is_ascii_alphanumeric() || ":_-.%".contains(c)))
}

/// Endereço `spotify:track:…` tirado de um link ou do caminho que o Spotify usa no D-Bus.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
pub fn track_uri(s: &str) -> Option<String> {
    let id = s.strip_prefix("spotify:track:").or_else(|| s.strip_prefix("/com/spotify/track/"))
        .or_else(|| s.strip_prefix("https://open.spotify.com/").and_then(|r| r.split_once("track/")).map(|(_, id)| id))?;
    let id = id.split(['?', '/']).next()?;
    (!id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric())).then(|| format!("spotify:track:{id}"))
}

/// A linha de `spotifast now-playing --raw`. Pelo SMTC ele não conta volume, aleatório nem repetição.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Raw { pub title: String, pub volume: Option<u8>, pub shuffle: Option<bool>, pub repeat: Option<base::Repeat>, pub art: Option<String> }
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
pub fn spotifast(line: &str) -> Option<Raw> {
    // state, title, artists, album, position_ms, duration_ms, volume, shuffle, repeat, art_url, saved, device
    let f: Vec<&str> = line.trim_end_matches(['\r', '\n']).split('\t').collect();
    if f.len() < 10 || f[1].is_empty() { return None; }
    Some(Raw {
        title: f[1].into(), volume: f[6].parse::<u8>().ok().map(|v| v.min(100)), shuffle: Some(f[7] == "on"),
        repeat: Some(match f[8] { "track" => base::Repeat::One, "context" => base::Repeat::All, _ => base::Repeat::Off }),
        art: f[9].starts_with("https://").then(|| f[9].into()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn names() {
        for (id, name, video, spotify) in [
            ("Spotify.exe", "Spotify", false, true), ("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", "Spotify", false, true), ("spotifast.exe", "Spotifast", false, true),
            ("Chrome", "Chrome", true, false), ("MSEdge", "Edge", true, false), ("308046B0AF4A39CB", "Firefox", true, false), ("firefox", "Firefox", true, false),
            ("Chrome._crx_cinhimbnkkaeohfgghhklpkn", "YouTube Music", false, false), ("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", "Apple Music", false, false),
            ("C:\\x\\tocador.exe", "Tocador", false, false), ("zen", "Zen", true, false), ("zenith", "Zenith", false, false),
        ] { assert_eq!(about(id, ""), About { name: name.into(), video, spotify }, "{id}"); }
        assert_eq!(about("rhythmbox", "Rhythmbox 3").name, "Rhythmbox 3");
    }
    #[test]
    fn uris() {
        assert!(is_uri("spotify:playlist:37i9dQZF1EYkqdzj48dyYq"));
        for bad in ["", "spotify:", "http://x", "spotify:a b", "spotify:track:x\" --y", "spotify:a&calc"] { assert!(!is_uri(bad), "{bad}"); }
        for s in ["spotify:track:4uLU6h", "/com/spotify/track/4uLU6h", "https://open.spotify.com/track/4uLU6h?si=1", "https://open.spotify.com/intl-pt/track/4uLU6h"] { assert_eq!(track_uri(s).as_deref(), Some("spotify:track:4uLU6h")); }
        assert_eq!(track_uri("https://open.spotify.com/episode/4uLU6h"), None);
    }
    #[test]
    fn spotifast_line() {
        let r = spotifast("playing\tNome\tFulano\tDisco\t1000\t200000\t37\ton\tcontext\thttps://i.scdn.co/image/a\tyes\tPC\n").unwrap();
        assert_eq!(r, Raw { title: "Nome".into(), volume: Some(37), shuffle: Some(true), repeat: Some(base::Repeat::All), art: Some("https://i.scdn.co/image/a".into()) });
        assert_eq!(spotifast("nothing"), None);
    }
}
