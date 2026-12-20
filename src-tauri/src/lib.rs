mod close_guard;
mod storage;

use tauri::{AppHandle, Config, Manager};

pub fn run() {
    let mut context = tauri::generate_context!();
    if tauri::is_dev() {
        separate_dev_app(context.config_mut());
    }

    tauri::Builder::default()
        // ほかの処理より先に二重起動を判定できるよう、最初に登録する
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(close_guard::CloseGuard::default())
        .on_window_event(close_guard::on_window_event)
        .on_page_load(|webview, _| webview.state::<close_guard::CloseGuard>().reset())
        .invoke_handler(tauri::generate_handler![
            storage::storage_dir,
            storage::load_family,
            storage::save_family,
            storage::export_file,
            storage::load_settings,
            storage::save_settings,
            close_guard::set_unsaved,
        ])
        .run(context)
        .expect("error while running tauri application");
}

/// `tauri dev` で起動した開発版を、配布版とは別のアプリとして扱う。
/// 保存先も二重起動の判定も識別子で決まるため、実データに触れず、配布版と同時に起動できる。
fn separate_dev_app(config: &mut Config) {
    config.identifier.push_str(".dev");
    for window in &mut config.app.windows {
        window.title.push_str("（開発版）");
    }
}

/// 2つ目を起動しようとしたとき、開いているウィンドウを前面に出す
fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        // 前面に出せなくても、起動中のアプリには影響しないため無視する
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}
