mod storage;

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            storage::storage_dir,
            storage::load_family,
            storage::save_family,
            storage::load_settings,
            storage::save_settings,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
