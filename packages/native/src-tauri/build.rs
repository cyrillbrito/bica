fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "is_desktop",
            "probe",
            "connect",
            "local_server",
            "start_local",
            "stop_local",
        ]),
    ))
    .expect("Cannot build native permissions")
}
