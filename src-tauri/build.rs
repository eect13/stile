fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&[
                "press_combo",
                "hide_window",
                "fit_window",
                "quit_app",
                "set_always_on_top",
                "set_open_at_login",
                "get_open_at_login",
                "get_window_position",
                "set_window_position",
            ]),
        ),
    )
    .expect("failed to run tauri-build");
}
