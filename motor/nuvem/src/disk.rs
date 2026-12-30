//! Pastas, gravação segura e o cofre da chave do Spotify.
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
};

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
/// Nome de arquivo estável para um texto ou imagem.
pub fn name(data: &[u8]) -> String {
    hex(&Sha256::digest(data)[..16])
}

/// (preferências, cache). `PALCO_DATA` troca as duas, para teste.
pub fn dirs() -> (PathBuf, PathBuf) {
    let var = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty()).map(PathBuf::from);
    if let Some(d) = var("PALCO_DATA") {
        return (d.clone(), d.join("cache"));
    }
    let home = var("HOME").unwrap_or_else(std::env::temp_dir);
    if cfg!(windows) {
        let base = var("APPDATA").unwrap_or_else(std::env::temp_dir);
        let local = var("LOCALAPPDATA").unwrap_or_else(|| base.clone());
        (base.join("Palco"), local.join("Palco").join("cache"))
    } else {
        // XDG só vale caminho absoluto
        let xdg = |k: &str, d: &str| var(k).filter(|p| p.is_absolute()).unwrap_or_else(|| home.join(d));
        (
            xdg("XDG_CONFIG_HOME", ".config").join("palco"),
            xdg("XDG_CACHE_HOME", ".cache").join("palco"),
        )
    }
}

/// Grava num arquivo ao lado e troca de nome: nunca fica pela metade. No Linux, só o usuário lê.
pub fn write(path: &Path, data: &[u8]) -> io::Result<()> {
    use std::sync::atomic::{AtomicU64, Ordering};
    static N: AtomicU64 = AtomicU64::new(0);
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension(format!("tmp{}-{}", std::process::id(), N.fetch_add(1, Ordering::Relaxed)));
    let mut o = fs::OpenOptions::new();
    o.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        o.mode(0o600);
    }
    let done = o
        .open(&tmp)
        .and_then(|mut f| f.write_all(data).and_then(|_| f.sync_all()))
        .and_then(|_| fs::rename(&tmp, path));
    if done.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    done
}

/// Mantém a pasta abaixo do teto, apagando os mais velhos.
pub fn prune(dir: &Path, max_bytes: u64, max_files: usize) {
    let Ok(read) = fs::read_dir(dir) else { return };
    let mut files: Vec<_> = read
        .flatten()
        .filter_map(|e| {
            let m = e.metadata().ok()?;
            m.is_file().then(|| (m.modified().ok(), m.len(), e.path()))
        })
        .collect();
    let mut total: u64 = files.iter().map(|f| f.1).sum();
    let mut count = files.len();
    if total <= max_bytes && count <= max_files {
        return;
    }
    files.sort_by_key(|f| f.0);
    for (_, len, path) in files {
        // sobra uma folga, para não podar a cada gravação
        if total <= max_bytes * 3 / 4 && count <= max_files * 3 / 4 {
            break;
        }
        if fs::remove_file(path).is_ok() {
            total -= len;
            count -= 1;
        }
    }
}

/// Onde a chave de renovação fica guardada.
pub trait Vault: Send + Sync {
    fn get(&self) -> Option<String>;
    /// `false`: não deu para guardar (vale só até fechar).
    fn set(&self, secret: &str) -> bool;
    fn delete(&self);
}

/// Arquivo só do usuário (0600).
pub struct FileVault(pub PathBuf);
impl Vault for FileVault {
    fn get(&self) -> Option<String> {
        fs::read_to_string(&self.0).ok().filter(|s| !s.is_empty())
    }
    fn set(&self, secret: &str) -> bool {
        write(&self.0, secret.as_bytes()).is_ok()
    }
    fn delete(&self) {
        let _ = fs::remove_file(&self.0);
    }
}

/// Credential Manager (Windows) ou Secret Service (Linux). Sem cofre no Linux, cai no arquivo 0600.
#[cfg(any(windows, target_os = "linux"))]
pub struct SystemVault {
    pub service: &'static str,
    /// Só no Linux.
    pub fallback: Option<FileVault>,
}
#[cfg(any(windows, target_os = "linux"))]
impl SystemVault {
    fn entry(&self) -> Option<keyring::Entry> {
        keyring::Entry::new(self.service, "spotify").ok()
    }
}
#[cfg(any(windows, target_os = "linux"))]
impl Vault for SystemVault {
    fn get(&self) -> Option<String> {
        // o arquivo só existe quando o cofre falhou na última gravação: então ele é o mais novo
        self.fallback
            .as_ref()
            .and_then(|f| f.get())
            .or_else(|| self.entry()?.get_password().ok())
    }
    fn set(&self, secret: &str) -> bool {
        if self.entry().is_some_and(|e| e.set_password(secret).is_ok()) {
            if let Some(f) = &self.fallback {
                f.delete();
            }
            return true;
        }
        self.fallback.as_ref().is_some_and(|f| f.set(secret))
    }
    fn delete(&self) {
        if let Some(e) = self.entry() {
            let _ = e.delete_credential();
        }
        if let Some(f) = &self.fallback {
            f.delete();
        }
    }
}

/// O cofre de verdade deste sistema. Em teste (`PALCO_DATA`) e no Mac, só o arquivo da pasta.
pub fn vault(config: &Path) -> Box<dyn Vault> {
    let file = FileVault(config.join("spotify.chave"));
    if std::env::var_os("PALCO_DATA").is_some() {
        return Box::new(file);
    }
    #[cfg(windows)]
    {
        drop(file);
        Box::new(SystemVault { service: "Palco", fallback: None })
    }
    #[cfg(target_os = "linux")]
    {
        Box::new(SystemVault { service: "Palco", fallback: Some(file) })
    }
    #[cfg(not(any(windows, target_os = "linux")))]
    {
        Box::new(file)
    }
}
