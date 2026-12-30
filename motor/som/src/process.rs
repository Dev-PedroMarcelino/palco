//! Achar, abrir e trazer para a frente o programa de um app de música no Windows.
use crate::apps;
use std::{ffi::c_void, path::Path};
use windows::{
    Win32::{
        Foundation::{CloseHandle, ERROR_SUCCESS, HANDLE, HWND, LPARAM, WPARAM},
        Storage::Packaging::Appx::GetPackageFamilyName,
        System::{Com::*, Diagnostics::ToolHelp::*, Threading::*},
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::*},
    },
    core::{BOOL, HSTRING, PCWSTR, PWSTR, w},
};

struct Owned(HANDLE);
impl Drop for Owned { fn drop(&mut self) { unsafe { let _ = CloseHandle(self.0); } } }
fn open(pid: u32) -> Option<Owned> { unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok().map(Owned) } }

/// Caminho completo do programa.
pub fn path(pid: u32) -> Option<String> {
    let p = open(pid)?; let mut buf = [0u16; 1024]; let mut n = buf.len() as u32;
    unsafe { QueryFullProcessImageNameW(p.0, PROCESS_NAME_FORMAT(0), PWSTR(buf.as_mut_ptr()), &mut n).ok()?; }
    Some(String::from_utf16_lossy(&buf[..n as usize]))
}
fn family(pid: u32) -> Option<String> {
    let p = open(pid)?; let mut buf = [0u16; 256]; let mut n = buf.len() as u32;
    unsafe { (GetPackageFamilyName(p.0, &mut n, Some(PWSTR(buf.as_mut_ptr()))) == ERROR_SUCCESS).then(|| String::from_utf16_lossy(&buf[..(n as usize).saturating_sub(1)])) }
}

/// O programa `exe` (nome do arquivo) é o do app `id`?
fn same(id: &str, exe: &str) -> bool {
    let (id, exe) = (apps::stem(id).to_lowercase(), apps::stem(exe).to_lowercase());
    // o Firefox se apresenta por um número; outros, por "com.editora.App"
    if id == "308046b0af4a39cb" { return exe == "firefox"; }
    id == exe || id.rsplit('.').next() == Some(&*exe) || id.split('.').next() == Some(&*exe)
}
/// O processo é do app `id`?
pub fn belongs(id: &str, pid: u32) -> bool {
    match id.split_once('!') { Some((f, _)) => family(pid).is_some_and(|p| p.eq_ignore_ascii_case(f)), None => path(pid).is_some_and(|p| same(id, &p)) }
}
/// Os processos do app, do sistema todo.
pub fn find(id: &str) -> Vec<u32> {
    let mut out = vec![];
    unsafe {
        let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).map(Owned) else { return out };
        let mut e = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(snap.0, &mut e).is_ok();
        while more {
            let end = e.szExeFile.iter().position(|c| *c == 0).unwrap_or(e.szExeFile.len());
            let ok = if id.contains('!') { belongs(id, e.th32ProcessID) } else { same(id, &String::from_utf16_lossy(&e.szExeFile[..end])) };
            if ok { out.push(e.th32ProcessID); }
            more = Process32NextW(snap.0, &mut e).is_ok();
        }
    }
    out
}

/// A janela principal: a de cima entre as visíveis e com título.
fn window(pids: &[u32]) -> Option<HWND> {
    struct Look<'a> { pids: &'a [u32], found: Option<HWND> }
    unsafe extern "system" fn each(h: HWND, l: LPARAM) -> BOOL {
        unsafe {
            let look = &mut *(l.0 as *mut Look); let mut pid = 0;
            GetWindowThreadProcessId(h, Some(&mut pid));
            if look.pids.contains(&pid) && IsWindowVisible(h).as_bool() && GetWindowTextLengthW(h) > 0 && GetWindow(h, GW_OWNER).is_err() { look.found = Some(h); return false.into(); }
        }
        true.into()
    }
    let mut look = Look { pids, found: None };
    unsafe { let _ = EnumWindows(Some(each), LPARAM(&mut look as *mut Look as *mut c_void as isize)); }
    look.found
}
/// Falso: o app não tem janela à mostra (fechado ou só na bandeja).
pub fn front(id: &str) -> bool {
    let Some(h) = window(&find(id)) else { return false };
    unsafe {
        if IsIconic(h).as_bool() { let _ = ShowWindow(h, SW_RESTORE); }
        let _ = SetForegroundWindow(h);
    }
    true
}
/// Aperta o "tocar" do teclado só para este app. Serve enquanto ele ainda não apareceu nos controles de mídia.
pub fn press_play(id: &str) {
    if let Some(h) = window(&find(id)) { unsafe { let _ = PostMessageW(Some(h), WM_APPCOMMAND, WPARAM(h.0 as usize), LPARAM(46 << 16)); } } // APPCOMMAND_MEDIA_PLAY
}

/// Abre um programa, um app da loja (`Editora.App_x!App`) ou um endereço `spotify:`.
pub fn start(target: &str, args: &str, quiet: bool) -> bool {
    let file = if target.contains('!') { format!("shell:AppsFolder\\{target}") } else if target.starts_with("spotify:") || Path::new(target).is_file() { target.to_string() } else { return false };
    let (file, args) = (HSTRING::from(file), HSTRING::from(args));
    // o Windows pede uma linha própria para isto
    std::thread::spawn(move || unsafe {
        let com = CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
        ShellExecuteW(None, w!("open"), &file, &args, PCWSTR::null(), if quiet { SW_SHOWNOACTIVATE } else { SW_SHOWNORMAL });
        if com.is_ok() { CoUninitialize(); }
    });
    true
}
