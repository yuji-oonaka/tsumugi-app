//! 保存していない入力があるときに、ウィンドウを閉じてよいかを確認する。
//! 入力があるかどうかは画面から伝わる。確認は、画面の状態によらず出せるWindowsの画面で行う。

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{Manager, State, Window, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

#[derive(Default)]
pub struct CloseGuard {
    /// 保存していない入力がある
    unsaved: AtomicBool,
    /// 確認画面を出している。続けて閉じようとしても、重ねて出さない
    asking: AtomicBool,
}

impl CloseGuard {
    /// 画面を読み込み直すと入力も消えるため、最初の状態に戻す
    pub fn reset(&self) {
        self.unsaved.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
pub fn set_unsaved(guard: State<CloseGuard>, unsaved: bool) {
    guard.unsaved.store(unsaved, Ordering::SeqCst);
}

pub fn on_window_event(window: &Window, event: &WindowEvent) {
    let WindowEvent::CloseRequested { api, .. } = event else {
        return;
    };
    let guard = window.state::<CloseGuard>();
    if !guard.unsaved.load(Ordering::SeqCst) {
        return;
    }
    api.prevent_close();
    if guard.asking.swap(true, Ordering::SeqCst) {
        return;
    }
    let closing = window.clone();
    window
        .dialog()
        .message("まだ保存していない入力があります。閉じると、その入力は消えます。\n保存済みの家系図はそのまま残ります。")
        .title("入力中の内容を破棄して閉じますか？")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "破棄して閉じる".into(),
            "入力に戻る".into(),
        ))
        .parent(window)
        .show(move |discard| {
            closing
                .state::<CloseGuard>()
                .asking
                .store(false, Ordering::SeqCst);
            if discard {
                // 閉じられなければ開いたままになり、入力は失われない
                let _ = closing.destroy();
            }
        });
}
