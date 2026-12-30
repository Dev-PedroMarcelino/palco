//! O estilo da música (e uma capa de reserva), perguntando à busca pública do iTunes. Vão só o título e o artista.
use crate::{Inner, lyrics::plain, pool::lock};
use serde_json::Value;
use std::{collections::HashMap, sync::Mutex, time::Duration};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Style { pub genre: Option<String>, pub cover: Option<String> }

#[derive(Default)]
pub struct Styles(Mutex<HashMap<String, Style>>);

fn simple(s: &str) -> String { s.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect() }

/// O resultado do mesmo artista; na falta, o estilo do primeiro com o mesmo título.
pub fn pick(rows: &[Value], title: &str, artist: &str) -> Style {
    let text = |r: &Value, k: &str| r[k].as_str().unwrap_or_default().to_string();
    let (t, a) = (simple(&plain(title)), simple(artist.split([',', '&', ';']).next().unwrap_or_default()));
    let same_artist = |r: &&Value| { let b = simple(&text(r, "artistName")); !a.is_empty() && !b.is_empty() && (b.contains(&a) || a.contains(&b)) };
    let same_title = |r: &&Value| { let b = simple(&plain(&text(r, "trackName"))); !t.is_empty() && (b.starts_with(&t) || (b.len() > 3 && t.starts_with(&b))) };
    let both = rows.iter().find(|r| same_artist(r) && same_title(r));
    let Some(r) = both.or_else(|| rows.iter().find(same_artist)) else { return Style::default() };
    Style {
        genre: r["primaryGenreName"].as_str().filter(|g| !g.is_empty() && g.len() < 60).map(Into::into),
        // a capa só serve se for desta música mesmo
        cover: both.and_then(|r| r["artworkUrl100"].as_str()).filter(|u| u.starts_with("https://")).map(|u| u.replace("100x100", "600x600")),
    }
}

impl Inner {
    /// Bloqueia até responder: chamar fora da linha da janela.
    pub fn style(&self, title: &str, artist: &str) -> Style {
        if self.cfg.fake || title.trim().is_empty() || artist.trim().is_empty() { return Style::default(); }
        let key = format!("{title}\n{artist}");
        if let Some(s) = lock(&self.styles.0).get(&key) { return s.clone(); }
        let Some(rows) = self.itunes(&format!("{} {}", plain(title), artist)) else { return Style::default() };
        let s = pick(&rows, title, artist);
        let mut m = lock(&self.styles.0);
        if m.len() > 400 { m.clear(); }
        m.insert(key, s.clone());
        s
    }
    /// `None`: a rede falhou (tenta de novo na próxima vez).
    fn itunes(&self, term: &str) -> Option<Vec<Value>> {
        let res = self.http.get(format!("{}/search", self.cfg.itunes)).query("term", term).query("media", "music").query("entity", "song").query("limit", "12").query("country", "BR")
            .config().timeout_global(Some(Duration::from_secs(6))).build().call().ok()?;
        if res.status().as_u16() != 200 { return None; }
        let body = res.into_body().into_with_config().limit(2 << 20).read_to_vec().ok()?;
        serde_json::from_slice::<Value>(&body).ok()?["results"].as_array().cloned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn picks_the_right_song() {
        let rows = serde_json::json!([
            { "artistName": "Outra Banda", "trackName": "Farol", "primaryGenreName": "Pop", "artworkUrl100": "https://x/100x100bb.jpg" },
            { "artistName": "Tomás e o Vento", "trackName": "Vela", "primaryGenreName": "Folk", "artworkUrl100": "https://y/100x100bb.jpg" },
            { "artistName": "Tomás e o Vento", "trackName": "Farol (Ao Vivo)", "primaryGenreName": "MPB", "artworkUrl100": "https://z/100x100bb.jpg" },
        ]);
        let rows = rows.as_array().unwrap();
        let s = pick(rows, "Farol", "Tomás e o Vento");
        assert_eq!((s.genre.as_deref(), s.cover.as_deref()), (Some("MPB"), Some("https://z/600x600bb.jpg")));
        // outra música do mesmo artista dá o estilo, mas não a capa
        let s = pick(rows, "Maré", "Tomás e o Vento, Convidada");
        assert_eq!((s.genre.as_deref(), s.cover), (Some("Folk"), None));
        assert_eq!(pick(rows, "Farol", "Ninguém"), Style::default());
        assert_eq!(pick(&[], "a", "b"), Style::default());
    }
}
