import { useState } from "react";
import { findPasswordProblem, INITIAL_PASSWORD } from "../state/password";
import { Modal } from "./Modal";

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}

function PasswordField({ label, value, onChange, ...rest }: PasswordFieldProps) {
  return (
    <label className="field">
      {label}
      <input
        type="password"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
    </label>
  );
}

interface UnlockDialogProps {
  usesInitialPassword: boolean;
  onUnlock: (password: string) => Promise<boolean>;
  onUnlocked: () => void;
  onClose: () => void;
}

export function UnlockDialog({
  usesInitialPassword,
  onUnlock,
  onUnlocked,
  onClose,
}: UnlockDialogProps) {
  const [password, setPassword] = useState("");
  const [failed, setFailed] = useState(false);

  const submit = async () => {
    if (await onUnlock(password)) {
      onUnlocked();
    } else {
      setFailed(true);
      setPassword("");
    }
  };
  return (
    <Modal title="ロックを解除" onClose={onClose} onSubmit={submit}>
      <p>解除すると、人物や関係の編集と書き出しができるようになります。</p>
      <PasswordField
        label="パスワード"
        value={password}
        onChange={setPassword}
        autoFocus
      />
      {usesInitialPassword && (
        <p className="hint">初期パスワードは {INITIAL_PASSWORD} です。</p>
      )}
      <p className="error" role="alert">
        {failed && "パスワードが違います。もう一度入力してください。"}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary">
          解除する
        </button>
      </div>
    </Modal>
  );
}

interface ChangePasswordDialogProps {
  usesInitialPassword: boolean;
  settingsPath: string;
  onChange: (password: string) => Promise<void>;
  onClose: () => void;
}

export function ChangePasswordDialog({
  usesInitialPassword,
  settingsPath,
  onChange,
  onClose,
}: ChangePasswordDialogProps) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    const found = findPasswordProblem(password, confirmation);
    setProblem(found);
    if (found) return;
    try {
      await onChange(password);
      onClose();
    } catch (reason) {
      setProblem(
        `保存できなかったため、パスワードは変わっていません。${reason}`,
      );
    }
  };
  return (
    <Modal title="パスワードを変更" onClose={onClose} onSubmit={submit}>
      {usesInitialPassword && (
        <p>初期パスワードのままです。自分だけが知るものに変更してください。</p>
      )}
      <PasswordField
        label="新しいパスワード"
        value={password}
        onChange={setPassword}
        autoFocus
      />
      <PasswordField
        label="新しいパスワード（確認）"
        value={confirmation}
        onChange={setConfirmation}
      />
      <p className="hint">
        このロックは誤操作を防ぐためのもので、データは暗号化されません。
        忘れたときは、アプリを終了して次のファイルを削除すると初期パスワードに戻ります。家系図は消えません。
        <br />
        <span className="path">{settingsPath}</span>
      </p>
      <p className="error" role="alert">
        {problem}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          {usesInitialPassword ? "あとで変更" : "キャンセル"}
        </button>
        <button type="submit" className="primary">
          変更する
        </button>
      </div>
    </Modal>
  );
}
