; アンインストールで「データを削除」を選んだとき、家系図と控えも消えることを確かめる。
; 「いいえ」なら、アプリだけを削除してデータを残す
!macro NSIS_HOOK_PREUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "家系図のデータと、すべての控えも削除します。元には戻せません。$\r$\n$\r$\n残したい場合は「いいえ」を選んでください（アプリだけを削除します）。$\r$\n$\r$\nデータも削除しますか？" /SD IDNO IDYES delete_data
    StrCpy $DeleteAppDataCheckboxState 0
    delete_data:
  ${EndIf}
!macroend
