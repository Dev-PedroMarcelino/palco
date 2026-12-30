//! Escuta o que o computador está tocando e conta, umas 60 vezes por segundo, quanto há em cada faixa de som,
//! do grave ao agudo. Nada é gravado: o som vira 48 números e some.
use cpal::{ErrorKind, SampleFormat, traits::{DeviceTrait, HostTrait, StreamTrait}};
use realfft::{RealFftPlanner, RealToComplex, num_complex::Complex};
use std::{sync::{Arc, atomic::{AtomicBool, Ordering}, mpsc::{Receiver, RecvTimeoutError, SyncSender, sync_channel}}, thread::JoinHandle, time::{Duration, Instant}};

pub const FAIXAS: usize = 48;
pub type Quadro = [u8; FAIXAS];
const JANELA: usize = 2048;
const PASSO: Duration = Duration::from_millis(16);

/// Enquanto existir, escuta. Ao sair de cena, para.
pub struct Ouvido { fim: Arc<AtomicBool>, linha: Option<JoinHandle<()>> }

impl Ouvido {
    /// `conta` é chamada de outra linha, só quando há som.
    pub fn liga(conta: impl FnMut(&Quadro) + Send + 'static) -> Self {
        let fim = Arc::new(AtomicBool::new(false));
        let f = fim.clone();
        let linha = std::thread::Builder::new().name("palco-ouvido".into()).spawn(move || escuta(&f, conta)).ok();
        Self { fim, linha }
    }
}
impl Drop for Ouvido {
    fn drop(&mut self) {
        self.fim.store(true, Ordering::Relaxed);
        if let Some(l) = self.linha.take() { let _ = l.join(); }
    }
}

struct Aberta { _som: cpal::Stream, rx: Receiver<Vec<f32>>, taxa: f32, id: Option<String>, caiu: Arc<AtomicBool> }

fn id_padrao() -> Option<String> { cpal::default_host().default_output_device()?.id().ok().map(|i| format!("{i:?}")) }

/// Liga na saída de som padrão, no modo que devolve o que está tocando.
fn abre() -> Option<Aberta> {
    let d = cpal::default_host().default_output_device()?;
    let c = d.default_output_config().ok()?;
    let (canais, taxa, formato) = (c.channels().max(1) as usize, c.sample_rate() as f32, c.sample_format());
    // se a análise atrasar, joga fora em vez de acumular
    let (tx, rx) = sync_channel::<Vec<f32>>(64);
    let caiu = Arc::new(AtomicBool::new(false));
    let som = match formato {
        SampleFormat::F32 => entrada::<f32>(&d, c.config(), canais, tx, caiu.clone(), |v| v),
        SampleFormat::I16 => entrada::<i16>(&d, c.config(), canais, tx, caiu.clone(), |v| v as f32 / 32768.0),
        SampleFormat::I32 => entrada::<i32>(&d, c.config(), canais, tx, caiu.clone(), |v| v as f32 / 2147483648.0),
        SampleFormat::U8 => entrada::<u8>(&d, c.config(), canais, tx, caiu.clone(), |v| (v as f32 - 128.0) / 128.0),
        _ => None,
    }?;
    som.play().ok()?;
    Some(Aberta { _som: som, rx, taxa, id: d.id().ok().map(|i| format!("{i:?}")), caiu })
}

fn entrada<T: cpal::SizedSample + Send + 'static>(d: &cpal::Device, c: cpal::StreamConfig, canais: usize, tx: SyncSender<Vec<f32>>, caiu: Arc<AtomicBool>, f: fn(T) -> f32) -> Option<cpal::Stream> {
    d.build_input_stream(
        c,
        move |dados: &[T], _: &cpal::InputCallbackInfo| {
            let mono = dados.chunks_exact(canais).map(|q| q.iter().map(|v| f(*v)).sum::<f32>() / canais as f32).collect();
            let _ = tx.try_send(mono);
        },
        move |e| if matches!(e.kind(), ErrorKind::DeviceNotAvailable | ErrorKind::StreamInvalidated | ErrorKind::BackendError | ErrorKind::PermissionDenied) { caiu.store(true, Ordering::Relaxed) },
        None,
    ).ok()
}

fn escuta(fim: &AtomicBool, mut conta: impl FnMut(&Quadro)) {
    let parou = || fim.load(Ordering::Relaxed);
    let espera = |d: Duration| { let ate = Instant::now() + d; while !parou() && Instant::now() < ate { std::thread::sleep(Duration::from_millis(50)); } };
    while !parou() {
        let Some(a) = abre() else { espera(Duration::from_secs(3)); continue };
        let mut an = Analise::nova(a.taxa);
        let (mut prox, mut confere) = (Instant::now(), Instant::now() + Duration::from_secs(2));
        while !parou() && !a.caiu.load(Ordering::Relaxed) {
            match a.rx.recv_timeout(PASSO) {
                Ok(s) => { an.poe(&s); for s in a.rx.try_iter() { an.poe(&s); } }
                Err(RecvTimeoutError::Timeout) => an.cala(),
                Err(RecvTimeoutError::Disconnected) => break,
            }
            let agora = Instant::now();
            if agora >= prox {
                prox = agora + PASSO;
                if let Some(q) = an.quadro() { conta(&q); }
            }
            // trocou o fone, a caixa…: segue a saída nova
            if agora >= confere {
                confere = agora + Duration::from_secs(2);
                if id_padrao() != a.id { break; }
            }
        }
        drop(a);
        espera(Duration::from_millis(300));
    }
}

/// Do som às faixas, com ganho que se ajusta sozinho: volume baixo no computador não deixa a banda parada.
struct Analise { fft: Arc<dyn RealToComplex<f32>>, som: Vec<f32>, i: usize, hann: Vec<f32>, dentro: Vec<f32>, fora: Vec<Complex<f32>>, cortes: Vec<(usize, usize)>, teto: f32, vazio: u32 }
impl Analise {
    fn nova(taxa: f32) -> Self {
        let fft = RealFftPlanner::<f32>::new().plan_fft_forward(JANELA);
        let hz = taxa / JANELA as f32;
        let (de, ate) = (38.0f32, 15000.0f32.min(taxa * 0.46));
        let ponto = |k: usize| de * (ate / de).powf(k as f32 / FAIXAS as f32) / hz;
        // cada faixa pega ao menos uma raia, sem repetir a anterior enquanto der
        let cortes = (0..FAIXAS).map(|k| { let a = ponto(k).floor().max(1.0) as usize; (a, (ponto(k + 1).ceil() as usize).clamp(a + 1, JANELA / 2)) }).collect();
        let hann = (0..JANELA).map(|i| 0.5 - 0.5 * (i as f32 / JANELA as f32 * std::f32::consts::TAU).cos()).collect();
        Self { dentro: fft.make_input_vec(), fora: fft.make_output_vec(), fft, som: vec![0.0; JANELA], i: 0, hann, cortes, teto: -30.0, vazio: 99 }
    }
    fn poe(&mut self, s: &[f32]) {
        for v in s { self.som[self.i] = if v.is_finite() { *v } else { 0.0 }; self.i = (self.i + 1) % JANELA; }
    }
    /// O Windows não manda nada quando ninguém toca.
    fn cala(&mut self) { self.som.fill(0.0); }

    /// `None`: silêncio.
    fn quadro(&mut self) -> Option<Quadro> {
        let forca = (self.som.iter().map(|v| v * v).sum::<f32>() / JANELA as f32).sqrt();
        if forca < 2e-5 { self.vazio = self.vazio.saturating_add(1); if self.vazio > 12 { return None; } } else { self.vazio = 0; }
        for (k, d) in self.dentro.iter_mut().enumerate() { *d = self.som[(self.i + k) % JANELA] * self.hann[k]; }
        self.fft.process(&mut self.dentro, &mut self.fora).ok()?;
        let mut db = [0f32; FAIXAS];
        for (k, (a, b)) in self.cortes.iter().enumerate() {
            let pico = self.fora[*a..*b].iter().map(|c| c.norm_sqr()).fold(0f32, f32::max);
            // música tem muito mais força no grave: compensa subindo aos poucos
            db[k] = 10.0 * (pico / (JANELA as f32 * 0.25).powi(2) + 1e-12).log10() + k as f32 * 0.55;
        }
        let alto = db.iter().copied().fold(-120f32, f32::max);
        // sobe na hora, desce devagar (uns 3 dB por segundo), e não amplia chiado
        self.teto = if alto > self.teto { self.teto + (alto - self.teto) * 0.35 } else { self.teto - 0.05 }.max(-62.0);
        let teto = self.teto;
        Some(db.map(|d| { let v = ((d - teto + 42.0) / 44.0).clamp(0.0, 1.0); (v.powf(1.35) * 255.0) as u8 }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn tom(hz: f32, forca: f32) -> Quadro {
        let mut a = Analise::nova(48000.0);
        let mut q = None;
        for n in 0..60 { let s: Vec<f32> = (0..800).map(|i| ((n * 800 + i) as f32 / 48000.0 * hz * std::f32::consts::TAU).sin() * forca).collect(); a.poe(&s); q = a.quadro(); }
        q.unwrap()
    }
    fn maior(q: &Quadro) -> usize { (0..FAIXAS).max_by_key(|k| q[*k]).unwrap() }
    #[test]
    fn low_and_high_land_apart() {
        let (g, m, a) = (maior(&tom(60.0, 0.5)), maior(&tom(900.0, 0.5)), maior(&tom(9000.0, 0.5)));
        assert!(g < 9 && (20..32).contains(&m) && a > 38, "{g} {m} {a}");
    }
    #[test]
    fn quiet_playback_still_shows() { let q = tom(100.0, 0.01); assert!(q[maior(&q)] > 180, "{q:?}"); }
    #[test]
    fn silence_is_none() {
        let mut a = Analise::nova(44100.0);
        a.poe(&[0.0; 4096]);
        assert!((0..20).map(|_| a.quadro()).last().unwrap().is_none());
    }
    #[test]
    fn bands_cover_without_gaps() {
        for taxa in [44100.0, 48000.0, 96000.0, 192000.0] { let a = Analise::nova(taxa); assert_eq!(a.cortes.len(), FAIXAS); assert!(a.cortes.iter().all(|(a, b)| a < b && *b <= JANELA / 2)); }
    }
}
