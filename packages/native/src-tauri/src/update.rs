//! Updates from the release workflow's GitHub Releases, see docs/releasing.md.

use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

/// Builds from source keep version 0.0.0, so a release never replaces them.
pub fn enabled(app: &AppHandle) -> bool {
    !cfg!(debug_assertions) && app.package_info().version.to_string() != "0.0.0"
}

/// Looks for an update and offers it. A `manual` check also says when there is none.
pub fn check(app: AppHandle, manual: bool) {
    // The dialogs block until answered, so the check runs off the async runtime.
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = offer(&app, manual) {
            if manual {
                message(&app, "Bica couldn't update", &error, MessageDialogKind::Error);
            }
        }
    });
}

fn offer(app: &AppHandle, manual: bool) -> Result<(), String> {
    if !enabled(app) {
        if manual {
            message(
                app,
                "Updates are off",
                "This copy of Bica was built from source. Build it again to update.",
                MessageDialogKind::Info,
            );
        }
        return Ok(());
    }
    let updater = app.updater().map_err(|e| e.to_string())?;
    let update = tauri::async_runtime::block_on(updater.check()).map_err(|e| e.to_string())?;
    let Some(update) = update else {
        if manual {
            let version = app.package_info().version.to_string();
            message(
                app,
                "Bica is up to date",
                &format!("Version {version} is the latest."),
                MessageDialogKind::Info,
            );
        }
        return Ok(());
    };
    let install = app
        .dialog()
        .message("Bica restarts to finish, and so does a server it keeps running in the background. Open windows reload.")
        .title(format!("Bica {} is available", update.version))
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Install and Restart".into(),
            "Later".into(),
        ))
        .blocking_show();
    if !install {
        return Ok(());
    }
    tauri::async_runtime::block_on(update.download_and_install(|_, _| {}, || {}))
        .map_err(|e| e.to_string())?;
    crate::local::restart_agent();
    app.restart();
}

fn message(app: &AppHandle, title: &str, text: &str, kind: MessageDialogKind) {
    app.dialog()
        .message(text)
        .title(title)
        .kind(kind)
        .blocking_show();
}
