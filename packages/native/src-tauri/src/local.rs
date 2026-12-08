//! Running Bica's server on this Mac: either as the app's own child, stopped when
//! the app quits, or as the launchd agent that keeps running after it.

use std::{
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::Manager;

/// `bica`'s defaults, so the app finds the Bica you already run.
pub struct Setup {
    pub port: u16,
    data: PathBuf,
    label: String,
}

impl Setup {
    pub fn url(&self) -> String {
        format!("http://127.0.0.1:{}/", self.port)
    }
}

pub fn setup() -> Result<Setup, String> {
    let data = std::env::var_os("BICA_DATA_DIR")
        .map(Into::into)
        .unwrap_or_else(|| home().unwrap_or_default().join(".bica/data"));
    let port = match std::env::var("BICA_APP_PORT") {
        Ok(port) => port.parse().map_err(|_| format!("Not a port: {port}"))?,
        Err(_) => 3141,
    };
    // Another port gets its own agent, so a test server never replaces the real one.
    let label = if port == 3141 {
        "sh.bica.server".into()
    } else {
        format!("sh.bica.server.{port}")
    };
    Ok(Setup { port, data, label })
}

fn home() -> Result<PathBuf, String> {
    Ok(std::env::var_os("HOME").ok_or("HOME is not set")?.into())
}

pub fn answers(port: u16) -> bool {
    std::net::TcpStream::connect_timeout(
        &std::net::SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_millis(300),
    )
    .is_ok()
}

fn running_pid(data: &Path) -> Option<String> {
    let pid = std::fs::read_to_string(data.join("server.pid"))
        .ok()?
        .trim()
        .to_string();
    let alive = Command::new("kill")
        .args(["-0", &pid])
        .stderr(Stdio::null())
        .status()
        .ok()?
        .success();
    alive.then_some(pid)
}

fn escape_xml(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

/// An app opened from the Finder, like launchd, starts with a bare environment;
/// agents need the git, bun and tools the login shell finds, and Open in editor
/// needs its editor.
fn login_env() -> Vec<(&'static str, String)> {
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let login_var = |name: &str| {
        Command::new(&shell)
            .args(["-lc", &format!("printf %s \"${name}\"")])
            .output()
            .ok()
            .and_then(|out| String::from_utf8(out.stdout).ok())
            .filter(|value| !value.is_empty())
    };
    let mut env = vec![(
        "PATH",
        login_var("PATH").unwrap_or_else(|| "/usr/bin:/bin:/usr/sbin:/sbin".into()),
    )];
    for name in ["VISUAL", "EDITOR"] {
        if let Some(value) = login_var(name) {
            env.push((name, value));
        }
    }
    env
}

fn binary(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(if cfg!(debug_assertions) {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("binaries/bica")
    } else {
        app.path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("bica")
    })
}

fn log_file(setup: &Setup) -> Result<PathBuf, String> {
    let logs = home()?.join("Library/Logs/Bica");
    std::fs::create_dir_all(&logs).map_err(|e| e.to_string())?;
    Ok(logs.join(format!("{}.log", setup.label)))
}

fn agent_file(setup: &Setup) -> Result<PathBuf, String> {
    Ok(home()?
        .join("Library/LaunchAgents")
        .join(format!("{}.plist", setup.label)))
}

fn launchd_domain() -> Result<String, String> {
    let out = Command::new("id")
        .arg("-u")
        .output()
        .map_err(|e| e.to_string())?;
    let uid = String::from_utf8(out.stdout).map_err(|e| e.to_string())?;
    Ok(format!("gui/{}", uid.trim()))
}

/// Whether launchd has the agent loaded, running or about to run it.
fn agent_loaded(setup: &Setup) -> bool {
    let Ok(domain) = launchd_domain() else {
        return false;
    };
    Command::new("launchctl")
        .args(["print", &format!("{domain}/{}", setup.label)])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|status| status.success())
}

fn unload_agent(setup: &Setup) -> Result<(), String> {
    let domain = launchd_domain()?;
    // A missing agent makes bootout fail harmlessly.
    let _ = Command::new("launchctl")
        .args(["bootout", &format!("{domain}/{}", setup.label)])
        .stderr(Stdio::null())
        .status();
    let file = agent_file(setup)?;
    if file.exists() {
        std::fs::remove_file(&file).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn load_agent(app: &tauri::AppHandle, setup: &Setup) -> Result<(), String> {
    let home = home()?;
    let log = log_file(setup)?;
    let env: String = login_env()
        .iter()
        .map(|(name, value)| {
            format!(
                "\n    <key>{name}</key><string>{}</string>",
                escape_xml(value)
            )
        })
        .collect();
    let plist = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>{label}</string>
  <key>ProgramArguments</key>
  <array><string>{binary}</string><string>--port</string><string>{port}</string></array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>BICA_DATA_DIR</key><string>{data}</string>{env}
  </dict>
  <key>WorkingDirectory</key><string>{home}</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>StandardOutPath</key><string>{log}</string>
  <key>StandardErrorPath</key><string>{log}</string>
</dict>
</plist>
"#,
        label = escape_xml(&setup.label),
        binary = escape_xml(&binary(app)?.to_string_lossy()),
        port = setup.port,
        data = escape_xml(&setup.data.to_string_lossy()),
        home = escape_xml(&home.to_string_lossy()),
        log = escape_xml(&log.to_string_lossy()),
    );
    let file = agent_file(setup)?;
    std::fs::create_dir_all(file.parent().unwrap()).map_err(|e| e.to_string())?;
    std::fs::write(&file, plist).map_err(|e| e.to_string())?;
    // Reload so a moved app or new binary path takes effect.
    let domain = launchd_domain()?;
    let _ = Command::new("launchctl")
        .args(["bootout", &format!("{domain}/{}", setup.label)])
        .stderr(Stdio::null())
        .status();
    let status = Command::new("launchctl")
        .args(["bootstrap", &domain, &file.to_string_lossy()])
        .status()
        .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err(format!("launchctl could not load {}", file.display()));
    }
    Ok(())
}

/// The server the app started as its own child, stopped when the app quits.
#[derive(Default)]
pub struct OwnServer(Mutex<Option<Child>>);

impl OwnServer {
    fn running(&self) -> bool {
        let mut child = self.0.lock().unwrap();
        match child.as_mut().map(|c| c.try_wait()) {
            Some(Ok(None)) => true,
            Some(_) => {
                *child = None;
                false
            }
            None => false,
        }
    }

    /// SIGTERM first, so the server closes its MCP servers and frees `server.pid`.
    pub fn stop(&self) {
        let Some(mut child) = self.0.lock().unwrap().take() else {
            return;
        };
        let _ = Command::new("kill")
            .args(["-TERM", &child.id().to_string()])
            .status();
        let deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < deadline {
            if !matches!(child.try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let _ = child.kill();
        let _ = child.wait();
    }
}

#[derive(Clone, Copy, PartialEq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Runs {
    /// The app's own child.
    App,
    /// The launchd agent.
    Background,
    /// Something else answers on the port: `bica` or `bun run start` by hand.
    Other,
}

#[derive(serde::Serialize)]
pub struct Status {
    url: String,
    runs: Option<Runs>,
}

pub fn status(app: &tauri::AppHandle) -> Result<Status, String> {
    let setup = setup()?;
    let runs = if app.state::<OwnServer>().running() {
        Some(Runs::App)
    } else if agent_loaded(&setup) {
        Some(Runs::Background)
    } else if answers(setup.port) {
        Some(Runs::Other)
    } else {
        None
    };
    Ok(Status {
        url: setup.url(),
        runs,
    })
}

/// Starts the server in the given way, unless one already answers, and returns its address.
pub fn start(app: &tauri::AppHandle, mode: Runs) -> Result<String, String> {
    let setup = setup()?;
    if answers(setup.port) {
        return Ok(setup.url());
    }
    if let Some(pid) = running_pid(&setup.data) {
        return Err(format!(
            "Bica (pid {pid}) already uses {} on another port. Set BICA_APP_PORT to its port.",
            setup.data.display()
        ));
    }
    if !cfg!(target_os = "macos") {
        return Err("Starting a server is only built for macOS. Run bica yourself.".into());
    }
    let log = log_file(&setup)?;
    let own = app.state::<OwnServer>();
    match mode {
        Runs::Background => load_agent(app, &setup)?,
        Runs::App | Runs::Other => {
            // Choosing a server that stops on quit also means it shouldn't come back at login.
            unload_agent(&setup)?;
            let out = std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(&log)
                .map_err(|e| e.to_string())?;
            let child = Command::new(binary(app)?)
                .args(["--port", &setup.port.to_string()])
                .env("BICA_DATA_DIR", &setup.data)
                .envs(login_env())
                .current_dir(home()?)
                .stdin(Stdio::null())
                .stdout(out.try_clone().map_err(|e| e.to_string())?)
                .stderr(out)
                .spawn()
                .map_err(|e| e.to_string())?;
            *own.0.lock().unwrap() = Some(child);
        }
    }
    let deadline = Instant::now() + Duration::from_secs(30);
    while Instant::now() < deadline {
        if answers(setup.port) {
            return Ok(setup.url());
        }
        if mode != Runs::Background && !own.running() {
            break;
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    Err(format!("Bica did not start. See {}", log.display()))
}

/// The agent runs the `bica` inside the app, and a running one keeps the old
/// binary after an update until it restarts.
pub fn restart_agent() {
    let Ok(setup) = setup() else {
        return;
    };
    let Ok(domain) = launchd_domain() else {
        return;
    };
    if agent_loaded(&setup) {
        let _ = Command::new("launchctl")
            .args(["kickstart", "-k", &format!("{domain}/{}", setup.label)])
            .status();
    }
}

/// Stops the server the app started, either way; one started elsewhere is left alone.
pub fn stop(app: &tauri::AppHandle) -> Result<(), String> {
    let setup = setup()?;
    app.state::<OwnServer>().stop();
    if agent_loaded(&setup) || agent_file(&setup)?.exists() {
        unload_agent(&setup)?;
    }
    Ok(())
}
