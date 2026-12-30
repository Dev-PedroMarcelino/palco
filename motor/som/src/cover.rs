//! Capa no Windows: chega depois do título, e às vezes ainda é a da faixa anterior.
use base::Art;
use std::{sync::Arc, time::{Duration, Instant}};

#[derive(Debug, PartialEq)]
pub enum Verdict { Done, Again(Duration) }
#[derive(Default)]
pub struct Cover { key: String, album: String, since: Option<Instant>, tries: usize, last: Option<(String, Arc<[u8]>)>, pub art: Art }
/// Olhadas de novo enquanto a capa não vem.
const TRIES: [u64; 4] = [250, 600, 1500, 3000];

impl Cover {
    /// Vale a pena ler a imagem? Só com faixa nova, capa faltando, ou logo depois da troca.
    pub fn wants(&self, key: &str, now: Instant) -> bool {
        self.key != key || self.art == Art::None || self.since.is_some_and(|s| now.saturating_duration_since(s) < Duration::from_secs(6))
    }
    pub fn got(&mut self, key: &str, album: &str, img: Option<Arc<[u8]>>, now: Instant) -> Verdict {
        if self.key != key {
            // a imagem que estava à mostra passa a ser "a da faixa anterior"
            if let Art::Bytes(b) = std::mem::take(&mut self.art) { self.last = Some((std::mem::take(&mut self.album), b)); }
            (self.key, self.album, self.since, self.tries) = (key.into(), album.into(), Some(now), 0);
        }
        let more = TRIES.get(self.tries).map(|ms| Duration::from_millis(*ms));
        let old = img.as_ref().is_some_and(|b| self.last.as_ref().is_some_and(|(a, l)| l == b && (*a != self.album || a.is_empty())));
        match (img, more) {
            // igual à anterior, mas de outro álbum: espera um pouco antes de acreditar
            (Some(_), Some(d)) if old => { self.tries += 1; if self.art == Art::None { Verdict::Again(d) } else { Verdict::Done } }
            (Some(b), _) => { if self.art != Art::Bytes(b.clone()) { self.art = Art::Bytes(b); } Verdict::Done }
            (None, Some(d)) if self.art == Art::None => { self.tries += 1; Verdict::Again(d) }
            _ => Verdict::Done,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn b(n: u8) -> Option<Arc<[u8]>> { Some(vec![n; 4].into()) }
    fn art(n: u8) -> Art { Art::Bytes(b(n).unwrap()) }
    #[test]
    fn late_and_previous() {
        let t = Instant::now(); let mut c = Cover::default();
        assert!(c.wants("a", t)); assert_eq!(c.got("a", "A", b(1), t), Verdict::Done); assert_eq!(c.art, art(1));
        assert!(!c.wants("a", t + Duration::from_secs(9)));
        // faixa nova ainda com a capa velha, depois sem nenhuma, depois a certa
        assert!(matches!(c.got("b", "B", b(1), t), Verdict::Again(_))); assert_eq!(c.art, Art::None);
        assert!(matches!(c.got("b", "B", None, t), Verdict::Again(_)));
        assert_eq!(c.got("b", "B", b(2), t), Verdict::Done); assert_eq!(c.art, art(2));
        // um aviso atrasado não traz a velha de volta
        c.got("b", "B", b(1), t); assert_eq!(c.art, art(2));
    }
    #[test]
    fn same_album_same_cover() {
        let t = Instant::now(); let mut c = Cover::default(); c.got("a", "A", b(1), t);
        assert_eq!(c.got("b", "A", b(1), t), Verdict::Done); assert_eq!(c.art, art(1));
    }
    #[test]
    fn gives_up_waiting() {
        // coletâneas repetem a capa em álbuns diferentes: depois das tentativas, é ela mesmo
        let t = Instant::now(); let mut c = Cover::default(); c.got("a", "A", b(1), t);
        for _ in TRIES { assert!(matches!(c.got("b", "B", b(1), t), Verdict::Again(_))); }
        assert_eq!(c.got("b", "B", b(1), t), Verdict::Done); assert_eq!(c.art, art(1));
        for _ in TRIES { c.got("c", "C", None, t); }
        assert_eq!(c.got("c", "C", None, t), Verdict::Done); assert_eq!(c.art, Art::None);
    }
}
