use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;
use url::Url;

fn picker_only(window: &tauri::WebviewWindow) -> Result<(), String> {
    let url = window.url().map_err(|e| e.to_string())?;
    if window.label() != "launcher"
        || !(url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost"))
    {
        return Err("Native commands are restricted to the bundled server picker".into());
    }
    Ok(())
}

#[tauri::command]
fn is_desktop(window: tauri::WebviewWindow) -> Result<bool, String> {
    picker_only(&window)?;
    Ok(cfg!(desktop))
}

fn trusted_server(server: &str) -> Result<Url, String> {
    let url = Url::parse(server).map_err(|e| e.to_string())?;
    let host = url.host_str().ok_or("A server host is required")?;
    let loopback = host == "localhost" || host == "127.0.0.1" || host == "[::1]";
    // Match the existing server boundary; do not add cross-origin socket exceptions.
    let private_remote = url.scheme() == "https" && host.ends_with(".ts.net");
    if !(private_remote || (loopback && matches!(url.scheme(), "http" | "https")))
        || !url.username().is_empty()
        || url.password().is_some()
        || url.path() != "/"
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err("Use a private https://<machine>.<tailnet>.ts.net address (or a loopback server), without a path or credentials".into());
    }
    Ok(url)
}

#[derive(Debug, PartialEq)]
enum Navigation {
    Stay,
    Browser,
    Refuse,
}

fn is_web(target: &Url) -> bool {
    matches!(target.scheme(), "http" | "https")
}

fn navigation(target: &Url, origin: &url::Origin) -> Navigation {
    // WebKit applies this callback to subframes too; preserve empty preview frames.
    if target.as_str() == "about:blank" || target.as_str() == "about:srcdoc" {
        return Navigation::Stay;
    }
    if !is_web(target) {
        return Navigation::Refuse;
    }
    if &target.origin() == origin {
        return Navigation::Stay;
    }
    Navigation::Browser
}

#[tauri::command]
fn connect(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    server: String,
) -> Result<(), String> {
    picker_only(&window)?;
    let url = trusted_server(&server)?;
    if let Some(window) = app.get_webview_window("bica") {
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }
    let origin = url.origin();
    let handle = app.clone();
    let popup_handle = app.clone();
    let builder = WebviewWindowBuilder::new(&app, "bica", WebviewUrl::External(url));
    // A fixed size on the phone makes the page wider than the screen.
    #[cfg(desktop)]
    let builder = builder.title("Bica").inner_size(1280.0, 840.0);
    builder
        .on_navigation(move |target| match navigation(target, &origin) {
            Navigation::Stay => true,
            Navigation::Browser => {
                let _ = handle.opener().open_url(target.as_str(), None::<&str>);
                false
            }
            Navigation::Refuse => false,
        })
        .on_new_window(move |target, _| {
            if is_web(&target) {
                let _ = popup_handle
                    .opener()
                    .open_url(target.as_str(), None::<&str>);
            }
            tauri::webview::NewWindowResponse::Deny
        })
        .build()
        .map_err(|e| e.to_string())?;
    // The desktop picker is only a splash while the server starts; the phone keeps it to switch servers.
    #[cfg(desktop)]
    let _ = window.close();
    Ok(())
}

#[tauri::command]
async fn start_local(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<String, String> {
    picker_only(&window)?;
    #[cfg(mobile)]
    {
        let _ = app;
        Err("Phones connect to a server on your dev machine".into())
    }
    #[cfg(desktop)]
    {
        tauri::async_runtime::spawn_blocking(move || launch_backend(&app))
            .await
            .map_err(|e| e.to_string())?
    }
}

/// The background server: `bica`'s defaults, so the app finds the Bica you already run.
#[cfg(desktop)]
struct ServerSetup {
    port: u16,
    data: std::path::PathBuf,
    label: String,
}

#[cfg(desktop)]
fn server_setup() -> Result<ServerSetup, String> {
    let home = std::env::var_os("HOME").ok_or("HOME is not set")?;
    let data = std::env::var_os("BICA_DATA_DIR")
        .map(Into::into)
        .unwrap_or_else(|| std::path::Path::new(&home).join(".bica/data"));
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
    Ok(ServerSetup { port, data, label })
}

#[cfg(desktop)]
fn answers(port: u16) -> bool {
    std::net::TcpStream::connect_timeout(
        &std::net::SocketAddr::from(([127, 0, 0, 1], port)),
        std::time::Duration::from_millis(300),
    )
    .is_ok()
}

#[cfg(desktop)]
fn running_pid(data: &std::path::Path) -> Option<String> {
    let pid = std::fs::read_to_string(data.join("server.pid"))
        .ok()?
        .trim()
        .to_string();
    let alive = std::process::Command::new("kill")
        .args(["-0", &pid])
        .stderr(std::process::Stdio::null())
        .status()
        .ok()?
        .success();
    alive.then_some(pid)
}

#[cfg(desktop)]
fn escape_xml(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

#[cfg(desktop)]
fn launch_backend(app: &tauri::AppHandle) -> Result<String, String> {
    use std::{
        process::Command,
        time::{Duration, Instant},
    };
    let setup = server_setup()?;
    let url = format!("http://127.0.0.1:{}", setup.port);
    if answers(setup.port) {
        return Ok(url);
    }
    if let Some(pid) = running_pid(&setup.data) {
        return Err(format!(
            "Bica (pid {pid}) already uses {} on another port. Set BICA_APP_PORT to its port.",
            setup.data.display()
        ));
    }
    if !cfg!(target_os = "macos") {
        return Err(
            "Starting a background server is only built for macOS. Run bica yourself.".into(),
        );
    }
    let binary = if cfg!(debug_assertions) {
        std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("binaries/bica")
    } else {
        app.path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("bica")
    };
    let home = std::path::PathBuf::from(std::env::var_os("HOME").ok_or("HOME is not set")?);
    let logs = home.join("Library/Logs/Bica");
    std::fs::create_dir_all(&logs).map_err(|e| e.to_string())?;
    let log = logs.join(format!("{}.log", setup.label));
    // launchd starts with a bare environment; agents need the git, bun and tools the
    // login shell finds, and Open in editor needs its editor.
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let login_var = |name: &str| {
        Command::new(&shell)
            .args(["-lc", &format!("printf %s \"${name}\"")])
            .output()
            .ok()
            .and_then(|out| String::from_utf8(out.stdout).ok())
            .filter(|value| !value.is_empty())
    };
    let path = login_var("PATH").unwrap_or_else(|| "/usr/bin:/bin:/usr/sbin:/sbin".into());
    let editors: String = ["VISUAL", "EDITOR"]
        .iter()
        .filter_map(|name| {
            login_var(name).map(|value| {
                format!(
                    "\n    <key>{name}</key><string>{}</string>",
                    escape_xml(&value)
                )
            })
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
    <key>BICA_DATA_DIR</key><string>{data}</string>
    <key>PATH</key><string>{path}</string>{editors}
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
        binary = escape_xml(&binary.to_string_lossy()),
        port = setup.port,
        data = escape_xml(&setup.data.to_string_lossy()),
        path = escape_xml(&path),
        home = escape_xml(&home.to_string_lossy()),
        log = escape_xml(&log.to_string_lossy()),
    );
    let agents = home.join("Library/LaunchAgents");
    std::fs::create_dir_all(&agents).map_err(|e| e.to_string())?;
    let file = agents.join(format!("{}.plist", setup.label));
    std::fs::write(&file, plist).map_err(|e| e.to_string())?;
    let uid = String::from_utf8(
        Command::new("id")
            .arg("-u")
            .output()
            .map_err(|e| e.to_string())?
            .stdout,
    )
    .map_err(|e| e.to_string())?
    .trim()
    .to_string();
    let domain = format!("gui/{uid}");
    // Reload so a moved app or new binary path takes effect; a missing agent makes bootout fail harmlessly.
    let _ = Command::new("launchctl")
        .args(["bootout", &format!("{domain}/{}", setup.label)])
        .stderr(std::process::Stdio::null())
        .status();
    let status = Command::new("launchctl")
        .args(["bootstrap", &domain, &file.to_string_lossy()])
        .status()
        .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err(format!("launchctl could not load {}", file.display()));
    }
    let deadline = Instant::now() + Duration::from_secs(30);
    while Instant::now() < deadline {
        if answers(setup.port) {
            return Ok(url);
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    Err(format!("Bica did not start. See {}", log.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn decide(target: &str) -> Navigation {
        let origin = Url::parse("http://127.0.0.1:4100/").unwrap().origin();
        navigation(&Url::parse(target).unwrap(), &origin)
    }

    #[test]
    fn keeps_same_origin_and_preview_frames_in_app() {
        assert_eq!(
            decide("http://127.0.0.1:4100/artifacts/report.html"),
            Navigation::Stay
        );
        assert_eq!(decide("about:blank"), Navigation::Stay);
        assert_eq!(decide("about:srcdoc"), Navigation::Stay);
    }

    #[test]
    fn sends_other_web_origins_to_the_browser() {
        assert_eq!(decide("https://example.com/"), Navigation::Browser);
        assert_eq!(decide("http://127.0.0.1:4101/"), Navigation::Browser);
    }

    #[test]
    fn refuses_other_schemes() {
        for target in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "mailto:a@example.com",
            "tauri://localhost/",
            "data:text/html,x",
        ] {
            assert_eq!(decide(target), Navigation::Refuse, "{target}");
        }
    }

    #[test]
    fn accepts_only_loopback_or_tailnet_https_servers() {
        assert!(trusted_server("https://machine.tailnet.ts.net/").is_ok());
        assert!(trusted_server("http://127.0.0.1:3141/").is_ok());
        for server in [
            "http://machine.tailnet.ts.net/",
            "https://example.com/",
            "https://u:p@machine.tailnet.ts.net/",
            "https://machine.tailnet.ts.net/app",
        ] {
            assert!(trusted_server(server).is_err(), "{server}");
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![is_desktop, connect, start_local])
        .run(tauri::generate_context!())
        .expect("Cannot start Bica");
}
