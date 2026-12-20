//! アプリのデータフォルダへのファイル読み書き。
//! 内容の検査は行わず、文字列をそのまま受け渡す（検査は TypeScript の domain 層が担当する）。

use std::{
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
};

use chrono::{Local, NaiveDateTime};
use serde::Deserialize;
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const FAMILY_FILE: &str = "family.json";
const FAMILY_BACKUP_FILE: &str = "family.backup.json";
const SETTINGS_FILE: &str = "settings.json";
const BACKUP_DIR: &str = "backups";

/// 控えの種類。ファイル名の日時の形式と、残す数を決める
struct BackupKind {
    name_format: &'static str,
    keep: usize,
}

/// その日の最初の保存で残す、変更前の版
const DAILY: BackupKind = BackupKind {
    name_format: "family-%Y-%m-%d.json",
    keep: 14,
};

/// JSON読込や新規作成で、家系図を置き換える直前の版
const BEFORE_IMPORT: BackupKind = BackupKind {
    name_format: "family-before-import-%Y-%m-%d-%H%M%S.json",
    keep: 5,
};

impl BackupKind {
    fn file_name(&self, at: NaiveDateTime) -> String {
        at.format(self.name_format).to_string()
    }

    /// この種類の控えとしてアプリが付けた名前かどうか
    fn matches(&self, name: &str) -> bool {
        // 日付だけの形式も読み取れるよう、時刻を補ってから解釈する
        let parsed = NaiveDateTime::parse_from_str(name, self.name_format).or_else(|_| {
            NaiveDateTime::parse_from_str(
                &format!("{name} 00:00:00"),
                &format!("{} %H:%M:%S", self.name_format),
            )
        });
        parsed.is_ok_and(|at| self.file_name(at) == name)
    }
}

#[derive(Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SaveKind {
    /// 人物や関係の編集
    Edit,
    /// 別の家系図への置き換え
    Replace,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportKind {
    Json,
    Html,
    Csv,
}

/// エラーに、対象のファイルやフォルダの場所を付ける
fn at_path<T>(path: &Path, result: io::Result<T>) -> io::Result<T> {
    result.map_err(|e| io::Error::new(e.kind(), format!("{}: {e}", path.display())))
}

/// ファイルがなければ None を返す
fn read_optional(path: &Path) -> io::Result<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => at_path(path, Err(e)),
    }
}

fn read_text(path: &Path) -> io::Result<Option<String>> {
    let Some(bytes) = read_optional(path)? else {
        return Ok(None);
    };
    let text = String::from_utf8(bytes).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e));
    at_path(path, text).map(Some)
}

/// 一時ファイルに書き切ってから置き換える。途中で失敗したら一時ファイルを消し、元のファイルを残す
fn write_atomic(path: &Path, contents: &[u8]) -> io::Result<()> {
    let temp = path.with_extension("json.tmp");
    let write = || {
        let mut file = File::create(&temp)?;
        file.write_all(contents)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temp, path)
    };
    let result = write();
    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    at_path(path, result)
}

/// 控えを残してから保存する。控えを作れなければ、保存も行わない
fn write_family(dir: &Path, contents: &[u8], kind: SaveKind, now: NaiveDateTime) -> io::Result<()> {
    at_path(dir, fs::create_dir_all(dir))?;
    let path = dir.join(FAMILY_FILE);
    let Some(current) = read_optional(&path)? else {
        return write_atomic(&path, contents);
    };
    // 同じ内容で保存し直したときに、1つ前の版を失わないようにする
    if current == contents {
        return Ok(());
    }

    let backup_dir = dir.join(BACKUP_DIR);
    at_path(&backup_dir, fs::create_dir_all(&backup_dir))?;
    let daily = backup_dir.join(DAILY.file_name(now));
    if !daily.exists() {
        write_atomic(&daily, &current)?;
    }
    if kind == SaveKind::Replace {
        write_atomic(&backup_dir.join(BEFORE_IMPORT.file_name(now)), &current)?;
    }
    write_atomic(&dir.join(FAMILY_BACKUP_FILE), &current)?;
    write_atomic(&path, contents)?;

    for kind in [DAILY, BEFORE_IMPORT] {
        // 保存は済んでいるため、整理の失敗は知らせない。次の保存でやり直す
        let _ = remove_old_backups(&backup_dir, &kind);
    }
    Ok(())
}

/// 残す数を超えた古い控えを削除する。アプリが付けた名前以外のファイルには触れない
fn remove_old_backups(backup_dir: &Path, kind: &BackupKind) -> io::Result<()> {
    let mut names: Vec<String> = fs::read_dir(backup_dir)?
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|name| kind.matches(name))
        .collect();
    // 名前の日時は桁がそろっているため、名前順が日時順になる
    names.sort_unstable_by(|a, b| b.cmp(a));
    for name in names.iter().skip(kind.keep) {
        fs::remove_file(backup_dir.join(name))?;
    }
    Ok(())
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn storage_dir(app: AppHandle) -> Result<String, String> {
    Ok(data_dir(&app)?.display().to_string())
}

#[tauri::command]
pub fn load_family(app: AppHandle) -> Result<Option<String>, String> {
    read_text(&data_dir(&app)?.join(FAMILY_FILE)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_family(app: AppHandle, contents: String, kind: SaveKind) -> Result<(), String> {
    let now = Local::now().naive_local();
    write_family(&data_dir(&app)?, contents.as_bytes(), kind, now).map_err(|e| e.to_string())
}

/// 保存画面で選ばれた場所に書き出し、その場所を返す。取り消されたら None を返す。
/// 保存画面を閉じるまで待つため、画面が固まらないよう別スレッドで動く async にしている
#[tauri::command]
pub async fn export_file(
    window: WebviewWindow,
    contents: String,
    kind: ExportKind,
) -> Result<Option<String>, String> {
    let (title, filter, extension) = match kind {
        ExportKind::Json => ("バックアップを保存", "家系図ファイル", "json"),
        ExportKind::Html => ("閲覧専用HTMLを書き出す", "HTML", "html"),
        ExportKind::Csv => ("CSVを書き出す", "CSV", "csv"),
    };
    let name = format!("tsumugi-{}.{extension}", Local::now().format("%Y-%m-%d"));
    let Some(chosen) = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title(title)
        .set_file_name(name)
        .add_filter(filter, &[extension])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(|e| e.to_string())?;
    write_atomic(&path, contents.as_bytes()).map_err(|e| e.to_string())?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<Option<String>, String> {
    read_text(&data_dir(&app)?.join(SETTINGS_FILE)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_settings(app: AppHandle, contents: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    at_path(&dir, fs::create_dir_all(&dir))
        .and_then(|()| write_atomic(&dir.join(SETTINGS_FILE), contents.as_bytes()))
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::{Days, NaiveDate, TimeDelta};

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

        fn edit(&self, contents: &str, at: NaiveDateTime) {
            write_family(&self.0, contents.as_bytes(), SaveKind::Edit, at).unwrap();
        }

        fn replace(&self, contents: &str, at: NaiveDateTime) {
            write_family(&self.0, contents.as_bytes(), SaveKind::Replace, at).unwrap();
        }

        fn backups(&self) -> Vec<String> {
            let mut names: Vec<String> = fs::read_dir(self.0.join(BACKUP_DIR))
                .map(|entries| {
                    entries
                        .map(|e| e.unwrap().file_name().into_string().unwrap())
                        .collect()
                })
                .unwrap_or_default();
            names.sort();
            names
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    /// 2026年1月1日 9時から数えた日時
    fn day(days: u64) -> NaiveDateTime {
        NaiveDate::from_ymd_opt(2026, 1, 1)
            .unwrap()
            .and_hms_opt(9, 0, 0)
            .unwrap()
            + Days::new(days)
    }

    #[test]
    fn first_save_creates_folder_without_backup() {
        let dir = TestDir::new("first");
        dir.edit("一", day(0));
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("一"));
        assert_eq!(dir.read(FAMILY_BACKUP_FILE), None);
        assert!(dir.backups().is_empty());
    }

    #[test]
    fn save_keeps_the_previous_version() {
        let dir = TestDir::new("previous");
        for contents in ["1", "2", "3"] {
            dir.edit(contents, day(0));
        }
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("3"));
        assert_eq!(dir.read(FAMILY_BACKUP_FILE).as_deref(), Some("2"));
    }

    #[test]
    fn saving_same_contents_changes_nothing() {
        let dir = TestDir::new("same");
        for contents in ["1", "2"] {
            dir.edit(contents, day(0));
        }
        let before = dir.backups();
        dir.replace("2", day(1));
        assert_eq!(dir.read(FAMILY_BACKUP_FILE).as_deref(), Some("1"));
        assert_eq!(dir.backups(), before);
    }

    #[test]
    fn daily_backup_keeps_the_version_before_the_first_edit_of_the_day() {
        let dir = TestDir::new("daily");
        dir.edit("1", day(0));
        for contents in ["2", "3", "4"] {
            dir.edit(contents, day(1));
        }
        assert_eq!(dir.backups(), ["family-2026-01-02.json"]);
        assert_eq!(
            dir.read("backups/family-2026-01-02.json").as_deref(),
            Some("1")
        );
    }

    #[test]
    fn daily_backups_keep_14_edited_days() {
        let dir = TestDir::new("daily-limit");
        dir.edit("start", day(0));
        // 間が空いても、編集した日だけを数える
        for i in 1..=16 {
            dir.edit(&format!("{i}"), day(i * 10));
        }
        let backups = dir.backups();
        assert_eq!(backups.len(), 14);
        assert_eq!(backups[0], DAILY.file_name(day(30)));
        assert_eq!(backups[13], DAILY.file_name(day(160)));
    }

    #[test]
    fn replacing_keeps_5_versions_separately_from_daily() {
        let dir = TestDir::new("replace");
        dir.edit("0", day(0));
        for i in 1..=7 {
            dir.replace(&format!("{i}"), day(0) + TimeDelta::minutes(i));
        }
        let backups = dir.backups();
        assert_eq!(backups.len(), 6);
        assert_eq!(backups[0], "family-2026-01-01.json");
        assert_eq!(backups[1], "family-before-import-2026-01-01-090300.json");
        // 最後の読込の直前の版
        assert_eq!(
            dir.read("backups/family-before-import-2026-01-01-090700.json")
                .as_deref(),
            Some("6")
        );
    }

    #[test]
    fn cleanup_ignores_files_not_named_by_the_app() {
        let dir = TestDir::new("foreign");
        dir.edit("start", day(0));
        dir.edit("0", day(1));
        let foreign = [
            "family-2000-01-01 - コピー.json",
            "family-2000-1-1.json",
            "memo.txt",
        ];
        for name in foreign {
            fs::write(dir.0.join(BACKUP_DIR).join(name), "x").unwrap();
        }
        for i in 2..=20 {
            dir.edit(&format!("{i}"), day(i));
        }
        let backups = dir.backups();
        assert_eq!(backups.len(), 14 + foreign.len());
        for name in foreign {
            assert!(backups.iter().any(|b| b == name), "{name}");
        }
    }

    #[test]
    fn save_stops_when_backup_cannot_be_made() {
        let dir = TestDir::new("backup-failed");
        dir.edit("1", day(0));
        // 控えのフォルダと同名のファイルを置き、控えの作成を失敗させる
        fs::write(dir.0.join(BACKUP_DIR), "x").unwrap();
        let result = write_family(&dir.0, b"2", SaveKind::Edit, day(1));
        assert!(result.unwrap_err().to_string().contains(BACKUP_DIR));
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("1"));
    }

    #[test]
    fn failed_save_keeps_current_file() {
        let dir = TestDir::new("failed");
        dir.edit("1", day(0));
        // 一時ファイルと同名のフォルダを置き、書き込みを失敗させる
        fs::create_dir(dir.0.join("family.json.tmp")).unwrap();
        assert!(write_family(&dir.0, b"2", SaveKind::Edit, day(0)).is_err());
        assert_eq!(dir.read(FAMILY_FILE).as_deref(), Some("1"));
    }

    #[test]
    fn failed_write_leaves_no_temporary_file() {
        let dir = TestDir::new("temp");
        // 書き込み先と同名のフォルダを置き、最後の置き換えを失敗させる
        let target = dir.0.join("export.json");
        fs::create_dir_all(&target).unwrap();
        assert!(write_atomic(&target, b"1").is_err());
        assert_eq!(fs::read_dir(&dir.0).unwrap().count(), 1);
    }

    #[test]
    fn non_utf8_file_is_an_error() {
        let dir = TestDir::new("encoding");
        write_family(&dir.0, &[0x82, 0xa0], SaveKind::Edit, day(0)).unwrap();
        assert!(read_text(&dir.0.join(FAMILY_FILE)).is_err());
    }
}
