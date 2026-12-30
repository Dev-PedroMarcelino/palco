//! Mostra as faixas no terminal por uns segundos: `cargo run -p ouvido --example escuta`.
//! Com `tom`, toca junto um som bem baixinho que sobe do grave ao agudo, para conferir sem depender de música.
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::{Arc, atomic::{AtomicU32, Ordering}};

fn tom() -> Option<cpal::Stream> {
    let d = cpal::default_host().default_output_device()?;
    let c = d.default_output_config().ok()?;
    let (canais, taxa) = (c.channels() as usize, c.sample_rate() as f32);
    let (mut fase, mut t) = (0f32, 0f32);
    let s = d.build_output_stream(c.config(), move |b: &mut [f32], _: &cpal::OutputCallbackInfo| for q in b.chunks_mut(canais) {
        t += 1.0 / taxa;
        fase = (fase + 60.0 * 2f32.powf(t * 1.8) / taxa).fract();
        q.fill((fase * std::f32::consts::TAU).sin() * 0.002);
    }, |e| eprintln!("{e}"), None).ok()?;
    s.play().ok()?;
    Some(s)
}

fn main() {
    let n = Arc::new(AtomicU32::new(0));
    let c = n.clone();
    let o = ouvido::Ouvido::liga(move |q| {
        if c.fetch_add(1, Ordering::Relaxed) % 14 == 0 { println!("|{}|", q.iter().map(|v| b" .:-=+*#%@"[*v as usize * 9 / 255] as char).collect::<String>()); }
    });
    let _s = std::env::args().any(|a| a == "tom").then(tom);
    std::thread::sleep(std::time::Duration::from_secs(4));
    drop(o);
    println!("{} quadros", n.load(Ordering::Relaxed));
}
