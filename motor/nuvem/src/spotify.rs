//! Conta do Spotify, opcional: cada pessoa usa o próprio Client ID. Entra pelo navegador (PKCE): o Palco
//! nunca vê a senha e só guarda a chave de renovação, no cofre do sistema. Token nunca vai para log.
use crate::{Inner, Login, pool::lock};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    sync::Arc,
    time::{Duration, Instant},
};

pub const SCOPES: &str = "user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative";

/// Por que um pedido não deu certo.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fail {
    Off,
    Offline,
    Limit,
    Status(u16),
}
impl Fail {
    pub fn phrase(self) -> &'static str {
        match self {
            Fail::Off => "Conecte sua conta do Spotify.",
            Fail::Offline => "Sem resposta do Spotify. Confira a internet.",
            Fail::Limit => "O Spotify pediu uma pausa. Tente de novo em alguns minutos.",
            Fail::Status(401) => "O Spotify não aceitou a autorização. Conecte de novo.",
            Fail::Status(403) => "O Spotify recusou. Confira se sua conta está liberada no seu app do painel.",
            Fail::Status(404) => "Não achei isso no Spotify.",
            Fail::Status(_) => "O Spotify não respondeu direito. Tente de novo.",
        }
    }
    /// Para os pedidos que mexem na música.
    pub fn player_phrase(self) -> &'static str {
        match self {
            Fail::Status(403) => "O Spotify só deixa controlar a música em contas Premium.",
            Fail::Status(404) => "Abra o Spotify e toque alguma coisa primeiro.",
            other => other.phrase(),
        }
    }
}

#[derive(Clone, Copy)]
pub enum Method {
    Get,
    Post,
    Put,
}

struct Tokens {
    access: String,
    lasts: Duration,
    refresh: Option<String>,
    scope: Option<String>,
}
enum Refusal {
    Refused(String),
    Offline,
}

pub fn valid_client(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

/// base64 para endereços, sem os `=` do fim.
pub fn base64url(data: &[u8]) -> String {
    const ABC: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    for c in data.chunks(3) {
        let n = c.iter().enumerate().fold(0u32, |n, (i, &b)| n | (b as u32) << (16 - 8 * i));
        for i in 0..=c.len() {
            out.push(ABC[(n >> (18 - 6 * i) & 63) as usize] as char);
        }
    }
    out
}
fn random(n: usize) -> Option<String> {
    let mut b = vec![0; n];
    getrandom::fill(&mut b).ok()?;
    Some(base64url(&b))
}
pub fn encode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}
pub fn decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < b.len() {
        let hex = (b[i] == b'%').then(|| b.get(i + 1..i + 3)).flatten();
        match hex.and_then(|h| u8::from_str_radix(std::str::from_utf8(h).ok()?, 16).ok()) {
            Some(v) => {
                out.push(v);
                i += 3;
            }
            None => {
                out.push(if b[i] == b'+' { b' ' } else { b[i] });
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

impl Inner {
    pub fn client_id(&self) -> String {
        self.store.pref("clientID").unwrap_or_default()
    }

    pub fn connect(self: &Arc<Self>, client: &str) {
        let client = client.trim().to_string();
        let mut s = lock(&self.spot);
        s.attempt += 1;
        let attempt = s.attempt;
        if self.cfg.fake {
            s.login = Login::Waiting;
            drop(s);
            let me = self.clone();
            self.net.after(Duration::from_millis(1500), move || {
                let mut s = lock(&me.spot);
                if s.attempt == attempt {
                    s.on = true;
                    s.login = Login::On;
                    drop(s);
                    (me.notify)();
                }
            });
        } else if !valid_client(&client) {
            s.login = Login::Failed("O Client ID tem 32 letras e números. Confira se copiou inteiro.".into());
            drop(s);
        } else {
            s.login = Login::Waiting;
            drop(s);
            let me = self.clone();
            // thread própria: fica até cinco minutos esperando a pessoa
            std::thread::spawn(move || me.sign_in(&client, attempt));
        }
        (self.notify)();
    }

    /// Só a tentativa mais nova escreve o resultado.
    fn say(&self, attempt: u64, login: Login) {
        let mut s = lock(&self.spot);
        if s.attempt != attempt {
            return;
        }
        s.login = login;
        drop(s);
        (self.notify)();
    }
    fn current(&self, attempt: u64) -> bool {
        lock(&self.spot).attempt == attempt
    }

    fn sign_in(self: Arc<Self>, client: &str, attempt: u64) {
        let failed = |t: &str| Login::Failed(t.into());
        // a porta combinada pode demorar um instante para soltar da tentativa anterior; ocupada de vez, qualquer outra
        let mut door = None;
        for _ in 0..5 {
            door = TcpListener::bind(("127.0.0.1", self.cfg.port)).ok();
            if door.is_some() || !self.current(attempt) {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let door = door.or_else(|| TcpListener::bind(("127.0.0.1", 0)).ok());
        let Some((door, port)) = door.and_then(|d| {
            let port = d.local_addr().ok()?.port();
            d.set_nonblocking(true).ok()?;
            Some((d, port))
        }) else {
            return self.say(attempt, failed("Não consegui abrir a porta de resposta."));
        };
        let (Some(verifier), Some(state)) = (random(48), random(16)) else {
            return self.say(attempt, failed("Não consegui gerar o pedido."));
        };
        let redirect = format!("http://127.0.0.1:{port}/login");
        let challenge = base64url(&Sha256::digest(verifier.as_bytes()));
        let query: Vec<String> = [
            ("client_id", client),
            ("response_type", "code"),
            ("redirect_uri", &redirect),
            ("state", &state),
            ("scope", SCOPES),
            ("code_challenge_method", "S256"),
            ("code_challenge", &challenge),
        ]
        .iter()
        .map(|(k, v)| format!("{k}={}", encode(v)))
        .collect();
        if !self.current(attempt) {
            return;
        }
        if !(self.cfg.open)(&format!("{}/authorize?{}", self.cfg.accounts, query.join("&"))) {
            return self.say(attempt, failed("Não consegui abrir o navegador."));
        }
        let until = Instant::now() + Duration::from_secs(300);
        loop {
            if !self.current(attempt) {
                return;
            }
            if Instant::now() > until {
                return self.say(attempt, failed("Passou do tempo. Tente de novo."));
            }
            let Ok((mut stream, _)) = door.accept() else {
                std::thread::sleep(Duration::from_millis(100));
                continue;
            };
            let Some(params) = request(&mut stream) else { continue };
            let get = |n: &str| params.iter().find(|p| p.0 == n).map(|p| p.1.as_str());
            // só vale a resposta do pedido que saiu daqui
            if get("state") != Some(state.as_str()) {
                reply(&mut stream, "404 Not Found", "");
                continue;
            }
            if !self.current(attempt) {
                return;
            }
            let Some(code) = get("code") else {
                reply(&mut stream, "200 OK", &page("Tudo bem", "Nada foi conectado. Pode voltar pro Palco.", false));
                return self.say(attempt, failed("Você não autorizou. É só tentar de novo quando quiser."));
            };
            let result = self.enter(client, code, &redirect, &verifier, attempt);
            let body = match &result {
                Ok(()) => page("Conectado!", "Pode voltar pro Palco. Esta aba pode ser fechada.", true),
                Err(_) => page("Não deu certo", "Volte pro Palco e tente de novo.", false),
            };
            reply(&mut stream, "200 OK", &body);
            return self.say(attempt, result.map_or_else(failed, |()| Login::On));
        }
    }

    /// Troca o código pela autorização.
    fn enter(self: &Arc<Self>, client: &str, code: &str, redirect: &str, verifier: &str, attempt: u64) -> Result<(), &'static str> {
        let _one = lock(&self.renew);
        let form = [
            ("grant_type", "authorization_code"),
            ("code", code),
            ("redirect_uri", redirect),
            ("client_id", client),
            ("code_verifier", verifier),
        ];
        let tokens = self.token(&form).map_err(|e| match e {
            Refusal::Offline => "Sem resposta do Spotify. Confira a internet.",
            Refusal::Refused(_) => "O Spotify recusou a conexão. Confira o Client ID e tente de novo.",
        })?;
        if tokens.refresh.is_none() {
            return Err("O Spotify recusou a conexão. Tente de novo.");
        }
        {
            let mut s = lock(&self.spot);
            if s.attempt != attempt {
                return Err("Tentativa cancelada.");
            }
            s.forget(); // pode ser outra conta
            s.on = true;
        }
        self.set_pref("clientID", client);
        self.set_pref("conta", "1");
        self.keep(tokens);
        Ok(())
    }

    /// Guarda o que veio. Chamar com `renew` preso.
    fn keep(self: &Arc<Self>, t: Tokens) {
        if let Some(scope) = &t.scope {
            self.set_pref("escopo", scope);
        }
        {
            let mut s = lock(&self.spot);
            s.access = t.access;
            s.until = Instant::now() + t.lasts.saturating_sub(Duration::from_secs(60));
            if t.refresh.is_some() {
                s.refresh = t.refresh.clone();
            }
        }
        if let Some(refresh) = t.refresh
            && !self.cfg.vault.set(&refresh)
        {
            lock(&self.spot).notice = Some("Não consegui guardar a autorização: vai pedir de novo ao reabrir.".into());
        }
    }

    fn token(&self, form: &[(&str, &str)]) -> Result<Tokens, Refusal> {
        let res = self
            .http
            .post(format!("{}/api/token", self.cfg.accounts))
            .send_form(form.iter().copied())
            .map_err(|_| Refusal::Offline)?;
        let status = res.status().as_u16();
        let body = res.into_body().into_with_config().limit(1 << 20).read_to_vec().map_err(|_| Refusal::Offline)?;
        let j: Value = serde_json::from_slice(&body).unwrap_or_default();
        let text = |k: &str| j[k].as_str().map(String::from);
        match text("access_token") {
            Some(access) if status == 200 => Ok(Tokens {
                access,
                lasts: Duration::from_secs(j["expires_in"].as_u64().unwrap_or(3600)),
                refresh: text("refresh_token"),
                scope: text("scope"),
            }),
            _ if status >= 500 || status == 429 => Err(Refusal::Offline),
            _ => Err(Refusal::Refused(text("error").unwrap_or_default())),
        }
    }

    /// Token de acesso válido. Uma renovação por vez: quem chega no meio espera a mesma.
    fn access(self: &Arc<Self>) -> Result<(String, u64), Fail> {
        let _one = lock(&self.renew);
        let (epoch, kept) = {
            let s = lock(&self.spot);
            if !s.on {
                return Err(Fail::Off);
            }
            if !s.access.is_empty() && Instant::now() < s.until {
                return Ok((s.access.clone(), s.epoch));
            }
            if s.renew_failed.is_some_and(|t| t.elapsed() < Duration::from_secs(3)) {
                return Err(Fail::Offline);
            }
            (s.epoch, s.refresh.clone())
        };
        let Some(refresh) = kept.or_else(|| self.cfg.vault.get()) else {
            self.drop_account(epoch, "Não achei a autorização guardada. Conecte de novo.");
            return Err(Fail::Off);
        };
        let client = self.client_id();
        let form = [("grant_type", "refresh_token"), ("refresh_token", refresh.as_str()), ("client_id", client.as_str())];
        match self.token(&form) {
            Ok(mut t) => {
                if lock(&self.spot).epoch != epoch {
                    return Err(Fail::Off);
                }
                let access = t.access.clone();
                if t.refresh.is_none() {
                    lock(&self.spot).refresh = Some(refresh);
                } else if t.refresh.as_ref() == Some(&refresh) {
                    t.refresh = None;
                }
                self.keep(t);
                Ok((access, epoch))
            }
            // a autorização vale 180 dias
            Err(Refusal::Refused(e)) if e == "invalid_grant" => {
                self.drop_account(epoch, "A autorização venceu. Conecte de novo.");
                Err(Fail::Off)
            }
            Err(e) => {
                lock(&self.spot).renew_failed = Some(Instant::now());
                Err(if matches!(e, Refusal::Offline) { Fail::Offline } else { Fail::Status(400) })
            }
        }
    }

    /// Um pedido à API, com os mesmos cuidados do Mac: 401 renova uma vez, 429 espera o que o Spotify pedir.
    pub fn call(self: &Arc<Self>, method: Method, path: &str, query: &[(&str, &str)], body: Option<&Value>) -> Result<Value, Fail> {
        for again in [true, false] {
            if lock(&self.spot).pause.is_some_and(|t| Instant::now() < t) {
                return Err(Fail::Limit);
            }
            let (access, epoch) = self.access()?;
            let url = format!("{}{path}", self.cfg.api);
            let auth = format!("Bearer {access}");
            let pairs = query.iter().copied();
            let res = match method {
                Method::Get => self.http.get(url).query_pairs(pairs).header("Authorization", auth).call(),
                Method::Post => self.http.post(url).query_pairs(pairs).header("Authorization", auth).send_empty(),
                Method::Put => {
                    let req = self.http.put(url).query_pairs(pairs).header("Authorization", auth);
                    match body {
                        Some(b) => req.header("Content-Type", "application/json").send(b.to_string()),
                        None => req.send_empty(),
                    }
                }
            }
            .map_err(|_| Fail::Offline)?;
            let status = res.status().as_u16();
            if status == 401 && again {
                let mut s = lock(&self.spot);
                if s.access == access {
                    s.access.clear();
                }
                continue;
            }
            if status == 429 {
                let wait = res.headers().get("retry-after").and_then(|v| v.to_str().ok()?.trim().parse::<u64>().ok());
                // o limite é dividido com o Spotifast: recua
                lock(&self.spot).pause = Some(Instant::now() + Duration::from_secs(wait.unwrap_or(600).clamp(30, 86400)));
                return Err(Fail::Limit);
            }
            let bytes = res.into_body().into_with_config().limit(8 << 20).read_to_vec().map_err(|_| Fail::Offline)?;
            if !(200..300).contains(&status) {
                return Err(Fail::Status(status));
            }
            if lock(&self.spot).epoch != epoch {
                return Err(Fail::Off); // desconectou (ou trocou de conta) no meio
            }
            return Ok(serde_json::from_slice(&bytes).unwrap_or_default());
        }
        Err(Fail::Status(401))
    }

    pub fn disconnect(self: &Arc<Self>) {
        let epoch = {
            let mut s = lock(&self.spot);
            s.attempt += 1;
            s.epoch
        };
        self.drop_account(epoch, "");
    }

    /// Esquece a conta. Não espera o cofre: apagar vai para o segundo plano.
    fn drop_account(self: &Arc<Self>, epoch: u64, why: &str) {
        {
            let mut s = lock(&self.spot);
            if s.epoch != epoch {
                return;
            }
            s.forget();
            s.login = if why.is_empty() { Login::Off } else { Login::Failed(why.into()) };
        }
        if !self.cfg.fake {
            self.set_pref("conta", "0");
            let me = self.clone();
            self.disk.run(move || {
                let _one = lock(&me.renew);
                if !lock(&me.spot).on {
                    me.cfg.vault.delete();
                }
            });
        }
        (self.notify)();
    }
}

/// Os parâmetros de `GET /login?…`. Outro caminho: 404.
fn request(stream: &mut TcpStream) -> Option<Vec<(String, String)>> {
    // no Windows a conexão aceita herda o "não bloqueia"
    stream.set_nonblocking(false).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(1))).ok()?;
    stream.set_write_timeout(Some(Duration::from_secs(2))).ok()?;
    let mut got = Vec::new();
    let mut buf = [0; 2048];
    while !got.windows(4).any(|w| w == b"\r\n\r\n") && got.len() < 16384 {
        match stream.read(&mut buf) {
            Ok(n) if n > 0 => got.extend_from_slice(&buf[..n]),
            _ => break,
        }
    }
    let line = String::from_utf8_lossy(&got);
    let target = line.strip_prefix("GET ")?.split_whitespace().next()?.to_string();
    let (path, query) = target.split_once('?').unwrap_or((&target, ""));
    if path != "/login" {
        reply(stream, "404 Not Found", "");
        return None;
    }
    Some(query.split('&').filter_map(|p| p.split_once('=')).map(|(k, v)| (decode(k), decode(v))).collect())
}

fn reply(stream: &mut TcpStream, status: &str, body: &str) {
    let head = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(head.as_bytes()).and_then(|_| stream.write_all(body.as_bytes())).and_then(|_| stream.flush());
}

/// A página que o navegador mostra na volta: um disco girando na sala do Palco.
pub fn page(title: &str, text: &str, good: bool) -> String {
    PAGE.replace("pt-BR", if base::idioma::english() { "en" } else { "pt-BR" }).replace("{title}", base::tr(title)).replace("{text}", base::tr(text)).replace("{spin}", if good { "running" } else { "paused" })
}
const PAGE: &str = r#"<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Palco</title><style>
*{box-sizing:border-box;margin:0;padding:0}
body{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(120% 90% at 50% 0%,#4a2c1a 0%,#1f140f 55%,#140f0d 100%);color:#f3e6d4;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Ubuntu,sans-serif;text-align:center}
main{animation:up .6s cubic-bezier(.25,.8,.3,1) both}
.disc{width:188px;height:188px;margin:0 auto 34px;border-radius:50%;position:relative;background:repeating-radial-gradient(circle,#15100e 0 2px,#201815 3px 4px);box-shadow:0 24px 60px #0009,0 0 90px #ffb06030,inset 0 0 0 1px #ffffff14;animation:spin 6s linear infinite;animation-play-state:{spin}}
.disc::before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 20deg,transparent 0 40deg,#ffffff17 60deg,transparent 90deg 220deg,#ffffff10 240deg,transparent 270deg)}
.disc::after{content:"";position:absolute;inset:62px;border-radius:50%;background:radial-gradient(circle,#140f0d 0 5px,#f3dfb8 6px 9px,transparent 10px),linear-gradient(140deg,#ffcf8a,#d9783a 55%,#8f3f2a)}
h1{font-size:32px;font-weight:650;letter-spacing:-.02em;margin-bottom:8px}
p{color:#c9b7a2;max-width:30ch;margin:0 auto}
small{display:block;margin-top:40px;letter-spacing:.32em;text-transform:uppercase;font-size:11px;color:#8d7a68}
@keyframes spin{to{transform:rotate(1turn)}}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style></head><body><main><div class="disc"></div><h1>{title}</h1><p>{text}</p><small>Palco</small></main></body></html>"#;
