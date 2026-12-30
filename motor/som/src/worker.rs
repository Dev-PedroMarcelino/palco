//! A linha que ouve o sistema. Dorme até chegar um aviso; só marca hora quando algo tem prazo.
use crate::{core::{self, Act, Core, Order, Reading}, keep};
use base::*;
use std::{collections::VecDeque, path::PathBuf, sync::{Arc, Mutex, MutexGuard, PoisonError, mpsc::{Receiver, RecvTimeoutError, Sender}}, time::{Duration, Instant}};

#[derive(Clone, Debug, PartialEq)]
#[cfg_attr(not(any(target_os = "windows", target_os = "linux", target_os = "macos")), allow(dead_code))]
pub enum Msg {
    /// Abriu ou fechou algum app.
    List,
    /// Novidade num app; `full`: pode ter mudado a faixa.
    App { id: String, full: bool },
    /// Mudou o volume de algum app; `scan`: apareceu ou sumiu uma saída de som. Só no Windows: no Linux o volume vem com o resto.
    #[cfg_attr(not(target_os = "windows"), allow(dead_code))]
    Volume { scan: bool },
    Command,
    Quit,
}
#[cfg_attr(not(any(target_os = "windows", target_os = "linux", target_os = "macos")), allow(dead_code))]
pub enum Change { Open(Reading), /// Só estes continuam abertos.
    Only(Vec<String>) }
/// Olhar de novo daqui a pouco.
pub type Again = Vec<(Duration, Msg)>;

/// O que muda de um sistema para o outro. Vive na linha do som.
pub trait System: Sized {
    fn start(tx: Sender<Msg>) -> Option<Self>;
    fn read(&mut self, m: &Msg, again: &mut Again) -> Vec<Change>;
    fn act(&mut self, id: &str, act: &Act);
    /// Abre um app fechado. `id` vazio: qualquer um que fale `spotify:`.
    fn launch(&mut self, id: Option<&str>, launch: &str, act: &Act);
    /// O app abriu mas ainda não apareceu no sistema: pede direto a ele, se houver como.
    fn nudge(&mut self, _id: Option<&str>, _act: &Act) {}
}

#[derive(Clone)]
pub struct Shared(Arc<(Mutex<Core>, Mutex<VecDeque<Order>>)>);
impl Shared {
    pub fn new(held: Option<Reading>) -> Self { Self(Arc::new((Mutex::new(Core::new(held)), Mutex::default()))) }
    pub fn core(&self) -> MutexGuard<'_, Core> { self.0.0.lock().unwrap_or_else(PoisonError::into_inner) }
    fn orders(&self) -> MutexGuard<'_, VecDeque<Order>> { self.0.1.lock().unwrap_or_else(PoisonError::into_inner) }
    pub fn command(&self, c: Command, now: Instant) {
        // com as duas travas, a ordem da fila é a ordem em que a pessoa mandou
        let mut core = self.core();
        if let Some(o) = core.sent(c, now) { core::queue(&mut self.orders(), o); }
    }
}

/// App acabando de abrir para tocar.
struct Waking { id: Option<String>, act: Act, seen: bool, next: Instant, until: Instant }
/// Antes de `core::HOLD`, para a verdade já estar lida quando ela passar a valer.
const CONFIRM: Duration = Duration::from_millis(1400);
const STEP: Duration = Duration::from_secs(2);

pub fn run<S: System>(shared: Shared, tx: Sender<Msg>, rx: Receiver<Msg>, notify: Notify, folder: Option<PathBuf>) {
    let mut system = loop {
        if let Some(s) = S::start(tx.clone()) { break s; }
        // sem o serviço de mídia do sistema (acontece logo que o computador liga)
        let retry = Instant::now() + Duration::from_secs(30);
        while let Some(left) = retry.checked_duration_since(Instant::now()) { match rx.recv_timeout(left) { Ok(Msg::Quit) => return, Err(RecvTimeoutError::Disconnected) => return, _ => {} } }
    };
    let mut later: Vec<(Instant, Msg)> = vec![];
    let mut confirm: Vec<(Instant, String)> = vec![];
    let mut waking: Option<Waking> = None;
    let mut shown = shared.core().view(Instant::now());
    let mut saved = Saved::new(folder, &shared.core());
    let mut inbox = vec![Msg::List];
    loop {
        let mut again = Again::new();
        for m in std::mem::take(&mut inbox) {
            if m == Msg::Quit { saved.write(&shared.core(), true); return; }
            if m == Msg::Command { continue; }
            let changes = system.read(&m, &mut again);
            let (mut core, now) = (shared.core(), Instant::now());
            for c in changes { match c { Change::Open(r) => core.update(r, now), Change::Only(ids) => core.only(&ids, now) } }
        }
        loop {
            let Some(o) = shared.orders().pop_front() else { break };
            match o {
                Order::Do { id, act } => {
                    if act != Act::Open { waking = None; }
                    system.act(&id, &act);
                    // confere um pouco antes de a promessa vencer, mesmo que o app não avise nada
                    if act != Act::Open { confirm.retain(|c| c.1 != id); confirm.push((Instant::now() + CONFIRM, id)); }
                }
                Order::Wake { id, launch, act } => {
                    system.launch(id.as_deref(), &launch, &act);
                    let now = Instant::now();
                    waking = (act != Act::Open).then(|| Waking { id, act, seen: false, next: now + STEP, until: now + Duration::from_secs(20) });
                }
            }
        }
        let now = Instant::now();
        waking = waking.take().and_then(|w| wake(w, &mut system, &shared, now));
        for (d, m) in again { if m == Msg::List { later.retain(|x| x.1 != m); } later.push((now + d, m)); }

        let (view, due) = { let core = shared.core(); saved.write(&core, false); (core.view(now), core.due(now)) };
        if differs(&shown, &view, now) { notify(); }
        shown = view;

        // dorme até o próximo aviso; o que chegar junto vira uma leitura só
        let next = later.iter().map(|x| x.0).chain(confirm.iter().map(|x| x.0)).chain(due).chain(waking.as_ref().map(|w| w.next)).min();
        let first = match next {
            Some(t) => match rx.recv_timeout(t.saturating_duration_since(Instant::now())) { Ok(m) => Some(m), Err(RecvTimeoutError::Timeout) => None, Err(_) => return },
            None => match rx.recv() { Ok(m) => Some(m), Err(_) => return },
        };
        let now = Instant::now();
        let (ready, wait): (Vec<_>, Vec<_>) = later.into_iter().partition(|x| x.0 <= now);
        later = wait;
        let ripe: Vec<_> = confirm.extract_if(.., |c| c.0 <= now).map(|(_, id)| Msg::App { id, full: true }).collect();
        inbox = tidy(ready.into_iter().map(|x| x.1).chain(ripe).chain(first).chain(rx.try_iter()));
    }
}

/// Tira repetidos: dez avisos do mesmo app são uma leitura.
fn tidy(all: impl Iterator<Item = Msg>) -> Vec<Msg> {
    let mut out: Vec<Msg> = vec![];
    for m in all {
        let twin = out.iter_mut().find(|o| match (&**o, &m) { (Msg::App { id: a, .. }, Msg::App { id: b, .. }) => a == b, (Msg::Volume { .. }, Msg::Volume { .. }) => true, (a, b) => *a == *b });
        match (twin, m) {
            (Some(Msg::App { full, .. }), Msg::App { full: f, .. }) => *full |= f,
            (Some(Msg::Volume { scan }), Msg::Volume { scan: s }) => *scan |= s,
            (Some(_), _) => {}
            (None, m) => out.push(m),
        }
    }
    out
}

fn wake<S: System>(mut w: Waking, system: &mut S, shared: &Shared, now: Instant) -> Option<Waking> {
    let open = { let c = shared.core(); match &w.id { Some(id) => c.reading(id).cloned(), None => c.find_spotify().cloned() } };
    if w.act == Act::Play && open.as_ref().is_some_and(|r| r.play.playing) || now > w.until { return None; }
    // apareceu: um instante para ele se ajeitar antes do pedido
    if open.is_some() && !w.seen { (w.seen, w.next) = (true, now + Duration::from_millis(700)); }
    if now < w.next { return Some(w); }
    w.next = now + STEP;
    match (&open, &w.act) {
        // um endereço se pede uma vez só; o play pode repetir, que não faz mal
        (Some(r), Act::Uri(_)) => { system.act(&r.id, &w.act); return None; }
        (Some(r), _) => system.act(&r.id, &w.act),
        (None, _) => system.nudge(w.id.as_deref(), &w.act),
    }
    Some(w)
}

/// Vale a pena redesenhar? O tempo andando sozinho não conta.
fn differs(a: &Playback, b: &Playback, now: Instant) -> bool {
    a.track != b.track || a.playing != b.playing || a.volume != b.volume || a.shuffle != b.shuffle || a.repeat != b.repeat || a.can_seek != b.can_seek || a.app != b.app
        || core::position(a, now).abs_diff(core::position(b, now)) > 300
}

/// O que já está no arquivo.
struct Saved { folder: Option<PathBuf>, key: String, art: Art, playing: bool, position: u64 }
impl Saved {
    fn new(folder: Option<PathBuf>, core: &Core) -> Self {
        let mut s = Self { folder, key: String::new(), art: Art::None, playing: false, position: 0 };
        if let Some(r) = core.held() { s.note(r); }
        s
    }
    fn note(&mut self, r: &Reading) { if let Some(t) = &r.play.track { (self.key, self.art, self.playing, self.position) = (t.key.clone(), t.art.clone(), r.play.playing, r.play.position_ms); } }
    /// Grava quando a faixa ou a capa muda, quando para, e ao sair.
    fn write(&mut self, core: &Core, leaving: bool) {
        let (Some(dir), Some(r)) = (&self.folder, core.held()) else { return };
        let Some(t) = &r.play.track else { return };
        let (art, moved) = (t.art != self.art, !r.play.playing && r.play.position_ms != self.position);
        if t.key == self.key && !art && r.play.playing == self.playing && !moved && !(leaving && r.play.playing) { return; }
        let _ = keep::save(dir, r, core::position(&r.play, Instant::now()), art);
        self.note(r);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn many_notices_one_read() {
        let app = |id: &str, full| Msg::App { id: id.into(), full };
        assert_eq!(tidy([app("a", false), Msg::List, app("b", false), app("a", true), Msg::List, Msg::Volume { scan: false }, Msg::Volume { scan: true }].into_iter()),
            [app("a", true), Msg::List, app("b", false), Msg::Volume { scan: true }]);
    }
}
