//! Tipos que as partes do Palco trocam entre si. Mudou aqui, mudou pra todo mundo.
pub mod idioma;
pub use idioma::{tr, tr1};

use std::{path::PathBuf, sync::Arc, time::Instant};

/// Chamado de qualquer thread quando há novidade: a janela se redesenha.
pub type Notify = Arc<dyn Fn() + Send + Sync>;
pub type Pixels = Arc<image::RgbaImage>;

#[derive(Clone, Debug, Default, PartialEq, Eq, Hash)]
pub enum Art {
    #[default]
    None,
    /// Só https.
    Url(String),
    File(PathBuf),
    /// Imagem comprimida (o Windows entrega a capa assim).
    Bytes(Arc<[u8]>),
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Track {
    /// Igual enquanto for a mesma faixa. É o endereço `spotify:track:…` quando se sabe qual é.
    pub key: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub art: Art,
    /// 0: não se sabe.
    pub duration_ms: u64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Repeat { #[default] Off, All, One }

/// O que o app de música está fazendo. `None` nos campos: o app não oferece isso, e o botão some.
#[derive(Clone, Debug)]
pub struct Playback {
    pub track: Option<Track>,
    pub playing: bool,
    /// Posição no instante `at`; ver `position`.
    pub position_ms: u64,
    pub at: Instant,
    pub volume: Option<u8>,
    pub shuffle: Option<bool>,
    pub repeat: Option<Repeat>,
    pub can_seek: bool,
    /// Nome para mostrar: "Spotify", "Spotifast", "Apple Music"…
    pub app: String,
    /// Entende endereços `spotify:`.
    pub spotify: bool,
}
impl Default for Playback {
    fn default() -> Self {
        Self { track: None, playing: false, position_ms: 0, at: Instant::now(), volume: None, shuffle: None, repeat: None, can_seek: false, app: String::new(), spotify: false }
    }
}
impl Playback {
    /// Posição agora, sem passar do fim.
    pub fn position(&self) -> u64 {
        let p = self.position_ms + if self.playing { self.at.elapsed().as_millis() as u64 } else { 0 };
        match self.track.as_ref().map_or(0, |t| t.duration_ms) { 0 => p, d => p.min(d) }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum Command {
    PlayPause,
    Next,
    Previous,
    Seek(u64),
    Volume(u8),
    Shuffle(bool),
    Repeat(Repeat),
    /// Toca um endereço `spotify:`.
    Play(String),
    /// Traz o app de música para a frente (ou abre).
    Open,
}

/// Uma linha de lista: faixa, playlist, álbum ou artista.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Item {
    pub uri: String,
    pub title: String,
    /// Embaixo do título: artista, "32 músicas", "Álbum · Fulano"…
    pub subtitle: String,
    pub album: String,
    pub art: Art,
    pub kind: Kind,
    pub duration_ms: u64,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Kind { #[default] Track, Playlist, Album, Artist }

/// Pedido que chega depois.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Load<T> {
    #[default]
    Loading,
    Ready(T),
    /// Frase pronta para mostrar.
    Failed(String),
}

#[derive(Clone, Debug, PartialEq)]
pub struct Verse { pub at_ms: u64, pub text: String }
