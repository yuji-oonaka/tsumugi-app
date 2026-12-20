//! アプリのデータフォルダへのファイル読み書き。
//! 内容の検査は行わず、文字列をそのまま受け渡す（検査は TypeScript の domain 層が担当する）。

use std::{
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
};

use tauri::{AppHandle, Manager};

const FAMILY_FILE: &str = "family.json";
const FAMILY_BACKUP_FILE: &str = "family.backup.json";
const SETTINGS_FILE: &str = "settings.json";

/// ファイルがなければ None を返す
fn read_optional(path: &Path) -> io::Result<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

fn read_text(path: &Path) -> io::Result<Option<String>> {
    read_optional(path)?
        .map(|bytes| {
            String::from_utf8(bytes).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))
        })
        .transpose()
}

/// 一時ファイルに書き切ってから置き換える。途中で失敗しても、元のファイルは残る
fn write_atomic(path: &Path, contents: &[u8]) -> io::Result<()> {
    let temp = path.with_extension("json.tmp");
    let mut file = File::create(&temp)?;
    file.write_all(contents)?;
    file.sync_all()?;
    drop(file);
    fs::rename(&temp, path)
}

/// 直前の版をバックアップに残してから保存する
fn write_family(dir: &Path, contents: &[u8]) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let path = dir.join(FAMILY_FILE);
    if let Some(current) = read_optional(&path)? {
        // 同じ内容で保存し直したときに、1つ前の版を失わないようにする
        if current == contents {
            return Ok(());
        }
        write_atomic(&dir.join(FAMILY_BACKUP_FILE), &current)?;
    }
    write_atomic(&path, contents)
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn describe(dir: &Path, file: &str, error: io::Error) -> String {
    format!("{}: {error}", dir.join(file).display())
}

#[tauri::command]
pub fn storage_dir(app: AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?.display().to_string())
}

#[tauri::command]
pub fn load_family(app: AppHandle) -> Result<Option<String>, String> {
    let dir = data_dir(&app)?;
    read_text(&dir.join(FAMILY_FILE)).map_err(|e| describe(&dir, FAMILY_FILE, e))
}

#[tauri::command]
pub fn save_family(app: AppHandle, contents: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    write_family(&dir, contents.as_bytes()).map_err(|e| describe(&dir, FAMILY_FILE, e))
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<Option<String>, String> {
    let dir = data_dir(&app)?;
    read_text(&dir.join(SETTINGS_FILE)).map_err(|e| describe(&dir, SETTINGS_FILE, e))
}

#[tauri::command]
pub fn save_settings(app: AppHandle, contents: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    fs::create_dir_all(&dir)
        .and_then(|()| write_atomic(&dir.join(SETTINGS_FILE), contents.as_bytes()))
        .map_err(|e| describe(&dir, SETTINGS_FILE, e))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// テストごとの作業フォルダ。終了時に削除する
    struct TestDir(PathBuf);

    impl TestDir {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("tsumugi-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&dir);
            Self(dir)
        }

        fn read(&self, file: &str) -> Option<String> {
            read_text(&self.0.join(file)).unwrap()
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn first_save_creates_folder_without_backup() {
        let dir = TestDir::new("first");
        write_family(&dir.0, "一".as_bytes()).unwrap();
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("一"));
        assert_eq!(dir.read(FAMILY_BACKUP_FILE), None);
    }

    #[test]
    fn save_keeps_only_the_previous_version() {
        let dir = TestDir::new("previous");
        for contents in ["1", "2", "3"] {
            write_family(&dir.0, contents.as_bytes()).unwrap();
        }
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("3"));
        assert_eq!(dir.read(FAMILY_BACKUP_FILE).as_deref(), Some("2"));
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 2);
    }

    #[test]
    fn saving_same_contents_keeps_backup() {
        let dir = TestDir::new("same");
        for contents in ["1", "2", "2"] {
            write_family(&dir.0, contents.as_bytes()).unwrap();
        }
        assert_eq!(dir.read(FAMILY_BACKUP_FILE).as_deref(), Some("1"));
    }

    #[test]
    fn failed_save_keeps_current_file() {
        let dir = TestDir::new("failed");
        write_family(&dir.0, b"1").unwrap();
        // 一時ファイルと同名のフォルダを置き、書き込みを失敗させる
        fs::create_dir(dir.0.join("family.json.tmp")).unwrap();
        assert!(write_family(&dir.0, b"2").is_err());
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("1"));
    }

    #[test]
    fn non_utf8_file_is_an_error() {
        let dir = TestDir::new("encoding");
        write_family(&dir.0, &[0x82, 0xa0]).unwrap();
        assert!(read_text(&dir.0.join(FAMILY_FILE)).is_err());
    }
}
