//! Player de teste para o Windows: aparece nos controles de mídia, recebe os botões e NÃO faz som.
//!   tocador [segundos de vida] [tocando]
//! Copiado como `spotifast.exe`, também responde à linha de comando do Spotifast.
#[cfg(not(windows))]
fn main() { eprintln!("só no Windows"); }

#[cfg(windows)]
fn main() -> windows::core::Result<()> { real::main() }

#[cfg(windows)]
mod real {
    use std::{fs, io::Write, sync::{Arc, Mutex}, time::{Duration, Instant, SystemTime}};
    use windows::{
        Foundation::{TimeSpan, TypedEventHandler},
        Media::*,
        Storage::Streams::*,
        Win32::{Media::Audio::*, System::{Com::*, LibraryLoader::GetModuleHandleW, WinRT::ISystemMediaTransportControlsInterop}, UI::WindowsAndMessaging::*},
        core::{HSTRING, Interface, Result, factory, w},
    };

    const TRACKS: [(&str, &str, &str, i64); 3] = [("Teste Um", "Banda Muda", "Silêncio", 100), ("Teste Dois", "Banda Muda", "Outro Silêncio", 90), ("Teste Três", "Solo Mudo", "Terceiro", 80)];

    fn log(s: &str) {
        let path = std::env::current_exe().unwrap().with_extension("log");
        let t = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap().as_millis() % 1_000_000;
        if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(path) { let _ = writeln!(f, "{t:6} {s}"); }
    }
    fn cover(i: usize) -> IRandomAccessStreamReferenceOwned {
        let c = [[200, 40, 40], [40, 200, 40], [40, 40, 200]][i];
        let img = image::RgbImage::from_fn(300, 300, |x, y| image::Rgb(if (x / 30 + y / 30) % 2 == 0 { c } else { [240, 240, 240] }));
        let mut out = std::io::Cursor::new(vec![]);
        image::DynamicImage::ImageRgb8(img).write_to(&mut out, image::ImageFormat::Png).unwrap();
        let s = InMemoryRandomAccessStream::new().unwrap();
        let w = DataWriter::CreateDataWriter(&s).unwrap();
        w.WriteBytes(&out.into_inner()).unwrap(); w.StoreAsync().unwrap().cast::<windows_future::IAsyncOperation<u32>>().unwrap().join().unwrap(); w.DetachStream().unwrap();
        s.Seek(0).unwrap();
        RandomAccessStreamReference::CreateFromStream(&s).unwrap()
    }
    type IRandomAccessStreamReferenceOwned = RandomAccessStreamReference;

    struct State { i: usize, playing: bool, pos: i64, at: Instant }
    impl State { fn now(&self) -> i64 { self.pos + if self.playing { self.at.elapsed().as_millis() as i64 } else { 0 } } }

    fn publish(c: &SystemMediaTransportControls, s: &State, track: bool) -> Result<()> {
        let (title, artist, album, secs) = TRACKS[s.i];
        if track {
            // de propósito, como app ruim: o título chega com a capa velha, a certa só meio segundo depois
            let d = c.DisplayUpdater()?; d.SetType(MediaPlaybackType::Music)?;
            let m = d.MusicProperties()?; m.SetTitle(&HSTRING::from(title))?; m.SetArtist(&HSTRING::from(artist))?; m.SetAlbumTitle(&HSTRING::from(album))?;
            d.Update()?;
            let (c, i) = (c.clone(), s.i);
            std::thread::spawn(move || { std::thread::sleep(Duration::from_millis(500)); let _ = c.DisplayUpdater().and_then(|d| { d.SetThumbnail(&cover(i))?; d.Update() }); log("capa certa"); });
        }
        c.SetPlaybackStatus(if s.playing { MediaPlaybackStatus::Playing } else { MediaPlaybackStatus::Paused })?;
        let t = SystemMediaTransportControlsTimelineProperties::new()?; let span = |ms: i64| TimeSpan { duration: ms * 10_000 };
        t.SetEndTime(span(secs * 1000))?; t.SetMaxSeekTime(span(secs * 1000))?; t.SetPosition(span(s.now()))?;
        c.UpdateTimelineProperties(&t)
    }

    pub fn main() -> Result<()> {
        let args: Vec<String> = std::env::args().skip(1).collect();
        if args.first().is_some_and(|a| a.parse::<u64>().is_err()) { return cli(&args); }
        let life = args.first().and_then(|a| a.parse().ok()).unwrap_or(30);
        log(&format!("abriu {args:?}"));
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
            // uma sessão de som criada e nunca iniciada: existe no misturador, em silêncio
            let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let client: IAudioClient = en.GetDefaultAudioEndpoint(eRender, eConsole)?.Activate(CLSCTX_ALL, None)?;
            let format = client.GetMixFormat()?; client.Initialize(AUDCLNT_SHAREMODE_SHARED, 0, 10_000_000, 0, format, None)?;
            let volume: ISimpleAudioVolume = client.GetService()?;

            let module = GetModuleHandleW(None)?;
            unsafe extern "system" fn proc(h: windows::Win32::Foundation::HWND, m: u32, w: windows::Win32::Foundation::WPARAM, l: windows::Win32::Foundation::LPARAM) -> windows::Win32::Foundation::LRESULT {
                if m == WM_ACTIVATE && w.0 & 0xffff != 0 { log("veio para a frente"); }
                if m == WM_SIZE { log(&format!("janela {}", ["restaurada", "minimizada"][(w.0 as usize).min(1)])); }
                if m == WM_APPCOMMAND { log(&format!("WM_APPCOMMAND {}", l.0 >> 16)); return windows::Win32::Foundation::LRESULT(1); }
                unsafe { DefWindowProcW(h, m, w, l) }
            }
            let class = WNDCLASSW { lpfnWndProc: Some(proc), hInstance: module.into(), lpszClassName: w!("PalcoTocador"), ..Default::default() };
            RegisterClassW(&class);
            let hwnd = CreateWindowExW(WS_EX_NOACTIVATE, w!("PalcoTocador"), w!("Tocador de teste"), WS_OVERLAPPEDWINDOW, 0, 0, 200, 100, None, None, Some(module.into()), None)?;

            let _ = ShowWindow(hwnd, SW_SHOWMINNOACTIVE);
            let c: SystemMediaTransportControls = factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>()?.GetForWindow(hwnd)?;
            c.SetIsEnabled(true)?; c.SetIsPlayEnabled(true)?; c.SetIsPauseEnabled(true)?; c.SetIsNextEnabled(true)?; c.SetIsPreviousEnabled(true)?;
            c.SetShuffleEnabled(false)?; c.SetAutoRepeatMode(MediaPlaybackAutoRepeatMode::None)?;
            let state = Arc::new(Mutex::new(State { i: 0, playing: args.get(1).is_some(), pos: 0, at: Instant::now() }));
            let s = state.clone();
            c.ButtonPressed(&TypedEventHandler::<SystemMediaTransportControls, SystemMediaTransportControlsButtonPressedEventArgs>::new(move |c, e| {
                let (c, b) = (c.ok()?, e.ok()?.Button()?); let mut s = s.lock().unwrap();
                log(&format!("botão {}", match b { SystemMediaTransportControlsButton::Play => "tocar", SystemMediaTransportControlsButton::Pause => "pausar", SystemMediaTransportControlsButton::Next => "próxima", SystemMediaTransportControlsButton::Previous => "anterior", _ => "outro" }));
                (s.pos, s.at) = (s.now(), Instant::now()); let mut track = false;
                match b {
                    SystemMediaTransportControlsButton::Play => s.playing = true,
                    SystemMediaTransportControlsButton::Pause => s.playing = false,
                    SystemMediaTransportControlsButton::Next => { s.i = (s.i + 1) % 3; s.pos = 0; track = true; }
                    SystemMediaTransportControlsButton::Previous => { s.i = (s.i + 2) % 3; s.pos = 0; track = true; }
                    _ => {}
                }
                publish(c, &s, track)
            }))?;
            let s = state.clone();
            c.PlaybackPositionChangeRequested(&TypedEventHandler::<SystemMediaTransportControls, PlaybackPositionChangeRequestedEventArgs>::new(move |c, e| {
                let mut s = s.lock().unwrap(); s.pos = e.ok()?.RequestedPlaybackPosition()?.duration / 10_000; s.at = Instant::now(); log(&format!("buscar {}", s.pos)); publish(c.ok()?, &s, false)
            }))?;
            c.ShuffleEnabledChangeRequested(&TypedEventHandler::<SystemMediaTransportControls, ShuffleEnabledChangeRequestedEventArgs>::new(|c, e| { let on = e.ok()?.RequestedShuffleEnabled()?; log(&format!("aleatório {on}")); c.ok()?.SetShuffleEnabled(on) }))?;
            c.AutoRepeatModeChangeRequested(&TypedEventHandler::<SystemMediaTransportControls, AutoRepeatModeChangeRequestedEventArgs>::new(|c, e| { let m = e.ok()?.RequestedAutoRepeatMode()?; log(&format!("repetir {}", m.0)); c.ok()?.SetAutoRepeatMode(m) }))?;
            publish(&c, &state.lock().unwrap(), true)?;

            let (end, mut level) = (Instant::now() + Duration::from_secs(life), -1.0);
            let mut m = MSG::default();
            while Instant::now() < end {
                while PeekMessageW(&mut m, None, 0, 0, PM_REMOVE).as_bool() { DispatchMessageW(&m); }
                let v = volume.GetMasterVolume()?; if v != level { level = v; log(&format!("volume da sessão {v:.2}")); }
                std::thread::sleep(Duration::from_millis(15));
            }
            log("fechou");
            drop(client);
        }
        Ok(())
    }

    /// O que o Spotifast de verdade responde, com o estado num arquivo ao lado.
    fn cli(args: &[String]) -> Result<()> {
        let file = std::env::current_exe().unwrap().with_extension("raw");
        let mut f: Vec<String> = fs::read_to_string(&file).unwrap_or("playing\tTeste Um\tBanda Muda\tSilêncio\t0\t100000\t40\toff\toff\thttps://exemplo.invalid/capa\tno\tPC".into()).split('\t').map(Into::into).collect();
        if args[0] == "now-playing" { println!("{}", f.join("\t")); return Ok(()); }
        log(&format!("linha de comando {args:?}"));
        if let Some(i) = match args[0].as_str() { "volume" => Some(6), "shuffle" => Some(7), "repeat" => Some(8), _ => None } { f[i] = args[1].clone(); let _ = fs::write(file, f.join("\t")); }
        Ok(())
    }
}
