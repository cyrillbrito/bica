#[cfg(desktop)]
mod local;
#[cfg(desktop)]
mod update;

use std::{collections::HashMap, sync::Mutex, time::Duration};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;
use url::Url;

/// Each window is a pair: the picker `launcher<suffix>` and the Bica window
/// `bica<suffix>` it connects. The first has no suffix, later ones `-2`, `-3`, ….
const PICKER: &str = "launcher";
const BICA: &str = "bica";

fn suffix<'a>(label: &'a str, prefix: &str) -> Option<&'a str> {
    let rest = label.strip_prefix(prefix)?;
    (rest.is_empty()
        || rest
            .strip_prefix('-')
            .is_some_and(|n| n.parse::<u32>().is_ok()))
    .then_some(rest)
}

fn picker_only(window: &tauri::WebviewWindow) -> Result<&str, String> {
    let url = window.url().map_err(|e| e.to_string())?;
    let bundled = url.scheme() == "tauri"
        || url.host_str() == Some("tauri.localhost")
        // `tauri dev` serves the bundled pages from its own server.
        || (tauri::is_dev() && url.origin() == Url::parse("http://127.0.0.1:1430").unwrap().origin());
    match suffix(window.label(), PICKER) {
        Some(suffix) if bundled => Ok(suffix),
        _ => Err("Native commands are restricted to the bundled server picker".into()),
    }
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

fn navigation(target: &Url, origin: Option<&url::Origin>) -> Navigation {
    // WebKit applies this callback to subframes too; preserve empty preview frames.
    if target.as_str() == "about:blank" || target.as_str() == "about:srcdoc" {
        return Navigation::Stay;
    }
    if !is_web(target) {
        return Navigation::Refuse;
    }
    if origin == Some(&target.origin()) {
        return Navigation::Stay;
    }
    Navigation::Browser
}

/// The server each Bica window shows, by label. Switching servers moves a window
/// to another origin, so its link rules read this instead of a fixed one.
#[derive(Default)]
struct Origins(Mutex<HashMap<String, url::Origin>>);

/// Shows the picker for the window pair `suffix`; its Bica window stays until the picker connects.
#[cfg(desktop)]
fn show_picker(app: &tauri::AppHandle, suffix: &str, query: &str) -> Result<(), String> {
    let label = format!("{PICKER}{suffix}");
    if let Some(picker) = app.get_webview_window(&label) {
        return picker.set_focus().map_err(|e| e.to_string());
    }
    WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App(format!("index.html{query}").into()),
    )
    .title("Bica")
    .inner_size(480.0, 560.0)
    .build()
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(desktop)]
fn new_window(app: &tauri::AppHandle) -> Result<(), String> {
    let free = |n: &u32| {
        app.get_webview_window(&format!("{PICKER}-{n}")).is_none()
            && app.get_webview_window(&format!("{BICA}-{n}")).is_none()
    };
    let n = (2..).find(free).unwrap();
    show_picker(app, &format!("-{n}"), "?new")
}

#[cfg(desktop)]
fn switch_server(app: &tauri::AppHandle) -> Result<(), String> {
    let focused = app
        .webview_windows()
        .into_values()
        .find(|w| w.is_focused().unwrap_or(false));
    let Some(window) = focused else {
        return new_window(app);
    };
    let label = window.label();
    match suffix(label, BICA).or_else(|| suffix(label, PICKER)) {
        Some(suffix) => show_picker(app, suffix, "?switch"),
        None => new_window(app),
    }
}

/// The server's `GET /health` answer, if it gave one.
async fn health(url: &Url) -> Option<Vec<u8>> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .ok()?;
    let res = client.get(url.join("health").ok()?).send().await.ok()?;
    if !res.status().is_success() {
        return None;
    }
    res.bytes().await.ok().map(|b| b.to_vec())
}

#[tauri::command]
async fn probe(window: tauri::WebviewWindow, server: String) -> Result<bool, String> {
    picker_only(&window)?;
    let url = trusted_server(&server)?;
    // Bica's own health answer, not just any page: `tailscale serve` accepts
    // connections when the server behind it is down, and the same host on
    // another port may be another site.
    Ok(health(&url).await.is_some_and(|body| is_bica(&body)))
}

#[derive(serde::Deserialize)]
struct Health {
    app: String,
    #[serde(default, rename = "macOverlay")]
    mac_overlay: bool,
}

fn is_bica(body: &[u8]) -> bool {
    serde_json::from_slice::<Health>(body).is_ok_and(|h| h.app == "bica")
}

/// Whether the server's page draws its own row for the window buttons.
/// Older servers don't say, so their windows keep a normal title bar.
fn draws_mac_row(body: &[u8]) -> bool {
    serde_json::from_slice::<Health>(body).is_ok_and(|h| h.app == "bica" && h.mac_overlay)
}

/// Which Bica windows hide their title bar, by label. It is fixed when a
/// window is built, so switching to a server that differs builds it again.
#[derive(Default)]
struct Overlays(Mutex<HashMap<String, bool>>);

/// The page runs up under the window buttons, which sit in the sidebar's
/// top row, and the page learns it is in the Mac app from the user agent
/// alone, with no native call (docs/native.md). Only for a server whose
/// health says its page draws that row: an older page under a hidden title
/// bar puts the buttons over its search and can't move the window.
#[cfg(target_os = "macos")]
fn mac_chrome<'a, R: tauri::Runtime, M: Manager<R>>(
    builder: WebviewWindowBuilder<'a, R, M>,
    version: &str,
) -> WebviewWindowBuilder<'a, R, M> {
    builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(18.0, 32.0))
        .user_agent(&mac_user_agent(version))
}

#[cfg(any(target_os = "macos", test))]
/// WKWebView's own user agent, which Apple froze, plus Bica's token.
fn mac_user_agent(version: &str) -> String {
    format!("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) BicaMac/{version}")
}

#[tauri::command]
async fn connect(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    server: String,
) -> Result<(), String> {
    let suffix = picker_only(&window)?.to_string();
    let url = trusted_server(&server)?;
    let label = format!("{BICA}{suffix}");
    let overlay =
        cfg!(target_os = "macos") && health(&url).await.is_some_and(|b| draws_mac_row(&b));
    app.state::<Origins>()
        .0
        .lock()
        .unwrap()
        .insert(label.clone(), url.origin());
    let built = app
        .state::<Overlays>()
        .0
        .lock()
        .unwrap()
        .insert(label.clone(), overlay);
    let existing = app.get_webview_window(&label);
    if let (Some(bica), true) = (&existing, built == Some(overlay)) {
        bica.navigate(url).map_err(|e| e.to_string())?;
        bica.set_focus().map_err(|e| e.to_string())?;
    } else {
        if let Some(bica) = existing {
            bica.destroy().map_err(|e| e.to_string())?;
            // The label frees once the window is gone, a moment later.
            for _ in 0..40 {
                if app.get_webview_window(&label).is_none() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(25));
            }
        }
        let handle = app.clone();
        let popup_handle = app.clone();
        let window_label = label.clone();
        let builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(url));
        // A fixed size on the phone makes the page wider than the screen.
        #[cfg(desktop)]
        let builder = builder.title("Bica").inner_size(1280.0, 840.0);
        #[cfg(target_os = "macos")]
        let builder = if overlay {
            mac_chrome(builder, &app.package_info().version.to_string())
        } else {
            builder
        };
        builder
            .on_navigation(move |target| {
                let origins = handle.state::<Origins>();
                let origin = origins.0.lock().unwrap().get(&window_label).cloned();
                match navigation(target, origin.as_ref()) {
                    Navigation::Stay => true,
                    Navigation::Browser => {
                        let _ = handle.opener().open_url(target.as_str(), None::<&str>);
                        false
                    }
                    Navigation::Refuse => false,
                }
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
    }
    // The phone keeps its picker under the Bica window, to come back to.
    #[cfg(desktop)]
    let _ = window.close();
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
async fn local_server(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<local::Status, String> {
    picker_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || local::status(&app))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(desktop)]
#[tauri::command]
async fn start_local(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    mode: local::Runs,
) -> Result<String, String> {
    picker_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || local::start(&app, mode))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(desktop)]
#[tauri::command]
async fn stop_local(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    picker_only(&window)?;
    tauri::async_runtime::spawn_blocking(move || local::stop(&app))
        .await
        .map_err(|e| e.to_string())?
}

// Phones run no server; these keep one command list for both builds.
#[cfg(mobile)]
#[tauri::command]
fn local_server() -> Result<(), String> {
    Err("Phones connect to a server on your dev machine".into())
}

#[cfg(mobile)]
#[tauri::command]
fn start_local() -> Result<(), String> {
    Err("Phones connect to a server on your dev machine".into())
}

#[cfg(mobile)]
#[tauri::command]
fn stop_local() -> Result<(), String> {
    Err("Phones connect to a server on your dev machine".into())
}

#[cfg(desktop)]
fn menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
    let menu = Menu::default(app.handle())?;
    let new = MenuItem::with_id(app, "new-window", "New Window", true, Some("CmdOrCtrl+N"))?;
    let switch = MenuItem::with_id(
        app,
        "switch-server",
        "Switch Server…",
        true,
        Some("CmdOrCtrl+Shift+S"),
    )?;
    let updates = MenuItem::with_id(app, "check-updates", "Check for Updates…", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    for (index, item) in menu.items()?.iter().enumerate() {
        if let Some(submenu) = item.as_submenu() {
            // On macOS the first menu is the app's own, with About first.
            if index == 0 && cfg!(target_os = "macos") {
                submenu.insert(&updates, 1)?;
            }
            if submenu.text()? == "File" {
                submenu.insert_items(&[&new, &switch, &separator], 0)?;
            }
        }
    }
    app.set_menu(menu)?;
    app.on_menu_event(|app, event| {
        let _ = match event.id().as_ref() {
            "new-window" => new_window(app),
            "switch-server" => switch_server(app),
            "check-updates" => {
                update::check(app.clone(), true);
                Ok(())
            }
            _ => Ok(()),
        };
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn decide(target: &str) -> Navigation {
        let origin = Url::parse("http://127.0.0.1:4100/").unwrap().origin();
        navigation(&Url::parse(target).unwrap(), Some(&origin))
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
        let target = Url::parse("http://127.0.0.1:4100/").unwrap();
        assert_eq!(navigation(&target, None), Navigation::Browser);
    }

    #[test]
    fn refuses_other_schemes() {
        for target in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "mailto:a@example.com",
            "tauri://localhost/",
            "data:text/html,x",
            "bica:servers",
        ] {
            assert_eq!(decide(target), Navigation::Refuse, "{target}");
        }
    }

    #[test]
    fn pairs_windows_by_label() {
        assert_eq!(suffix("launcher", PICKER), Some(""));
        assert_eq!(suffix("launcher-3", PICKER), Some("-3"));
        assert_eq!(suffix("bica-2", BICA), Some("-2"));
        for label in ["launcherx", "launcher-", "launcher-x", "bica-2", "bica"] {
            assert_eq!(suffix(label, PICKER), None, "{label}");
        }
    }

    #[test]
    fn marks_the_mac_window_in_its_user_agent() {
        let agent = mac_user_agent("1.2.3");
        assert!(agent.starts_with("Mozilla/5.0 (Macintosh;"));
        assert!(agent.ends_with(" BicaMac/1.2.3"));
    }

    #[test]
    fn hides_the_title_bar_only_for_pages_that_draw_the_row() {
        assert!(draws_mac_row(br#"{"app":"bica","macOverlay":true}"#));
        for body in [
            &br#"{"app":"bica","runs":"binary"}"#[..],
            br#"{"app":"bica","macOverlay":false}"#,
            br#"{"app":"other","macOverlay":true}"#,
            b"not json",
        ] {
            assert!(!draws_mac_row(body));
        }
    }

    #[test]
    fn knows_bica_by_its_health_answer() {
        assert!(is_bica(br#"{"app":"bica","runs":"binary"}"#));
        for body in [
            &b"<!doctype html><title>Bica</title>"[..],
            br#"{"app":"other"}"#,
            br#"{"status":"ok"}"#,
        ] {
            assert!(!is_bica(body));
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
    let builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .manage(Origins::default())
        .manage(Overlays::default())
        .invoke_handler(tauri::generate_handler![
            is_desktop,
            probe,
            connect,
            local_server,
            start_local,
            stop_local
        ]);
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .manage(local::OwnServer::default())
        .setup(|app| {
            menu(app)?;
            if update::enabled(app.handle()) {
                update::check(app.handle().clone(), false);
            }
            Ok(())
        });
    builder
        .build(tauri::generate_context!())
        .expect("Cannot start Bica")
        .run(|_app, _event| {
            #[cfg(desktop)]
            if let tauri::RunEvent::Exit = _event {
                _app.state::<local::OwnServer>().stop();
            }
        });
}
