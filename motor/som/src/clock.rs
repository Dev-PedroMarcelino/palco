//! Posição da música no Windows. O sistema só diz "estava em X no instante Y", e nem todo app avisa ao pausar,
//! ao voltar ou ao trocar de faixa: sem cuidado, a agulha pula.
use std::time::{Duration, Instant};

#[derive(Clone, Copy, Debug)]
pub struct Line { /// Muda quando o app publica uma posição nova.
    pub stamp: i64, pub pos: u64, pub at: Instant }

#[derive(Clone, Debug)]
pub struct Clock { key: String, playing: bool, stamp: i64, sent: u64, pos: u64, at: Instant, since: Instant }
impl Clock {
    pub fn new(key: &str, playing: bool, l: Line, now: Instant) -> Self {
        Self { key: key.into(), playing, stamp: l.stamp, sent: l.pos, pos: l.pos, at: if playing { l.at } else { now }, since: l.at }
    }
    fn position(&self, now: Instant) -> u64 { self.pos + if self.playing { now.saturating_duration_since(self.at).as_millis() as u64 } else { 0 } }
    /// Devolve a posição e o instante dela.
    pub fn read(&mut self, key: &str, playing: bool, l: Line, now: Instant) -> (u64, Instant) {
        let (pos, changed) = (self.position(now), key != self.key);
        let news = l.stamp != self.stamp || l.pos != self.sent;
        if playing != self.playing || changed { self.since = now; }
        if changed && !news {
            // o tempo ainda é o da faixa anterior
            (self.pos, self.at) = (0, now);
        } else if news {
            // tocando: o tempo só anda desde que começou a tocar, mesmo que o aviso seja de antes da pausa
            (self.pos, self.at) = (l.pos, if playing { l.at.max(self.since.checked_sub(Duration::from_millis(500)).unwrap_or(self.since)) } else { now });
        } else {
            (self.pos, self.at) = (pos, now);
        }
        (self.key, self.playing, self.stamp, self.sent) = (key.into(), playing, l.stamp, l.pos);
        (self.pos, self.at)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn s(n: u64) -> Duration { Duration::from_secs(n) }
    #[test]
    fn silent_pause_and_resume() {
        let t = Instant::now(); let l = Line { stamp: 1, pos: 10_000, at: t };
        let mut c = Clock::new("a", true, l, t);
        assert_eq!(c.read("a", false, l, t + s(5)).0, 15_000); // pausou sem publicar posição
        assert_eq!(c.read("a", true, l, t + s(65)), (15_000, t + s(65))); // a pausa não conta
        assert_eq!(c.read("a", true, l, t + s(70)).0, 20_000);
    }
    #[test]
    fn next_track_does_not_inherit_the_time() {
        let t = Instant::now(); let l = Line { stamp: 1, pos: 180_000, at: t };
        let mut c = Clock::new("a", true, l, t);
        assert_eq!(c.read("b", true, l, t + s(5)), (0, t + s(5)));
        let l = Line { stamp: 2, pos: 300, at: t + s(5) };
        assert_eq!(c.read("b", true, l, t + s(6)).0, 300);
    }
    #[test]
    fn stale_time_after_resume() {
        // voltou a tocar e o app repete a posição com a hora de antes da pausa
        let t = Instant::now(); let mut c = Clock::new("a", false, Line { stamp: 1, pos: 40_000, at: t }, t);
        let (p, at) = c.read("a", true, Line { stamp: 2, pos: 40_000, at: t + s(1) }, t + s(60));
        assert_eq!(p, 40_000); assert!(at >= t + s(59));
    }
    #[test]
    fn opening_in_the_middle() {
        // o Discko abriu agora e a posição foi publicada há 30 s
        let t = Instant::now(); let l = Line { stamp: 1, pos: 10_000, at: t };
        let mut c = Clock::new("a", true, l, t + s(30));
        assert_eq!(c.read("a", true, l, t + s(31)).0, 41_000);
    }
}
