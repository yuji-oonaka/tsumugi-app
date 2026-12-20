import { useState } from "react";
import { createCredential, verifyPassword, type Credential } from "./password";

/** 閲覧ロックの状態。起動時は必ずロック中。パスワードはまだ保存されない */
export function useLock() {
  const [locked, setLocked] = useState(true);
  const [credential, setCredential] = useState<Credential | null>(null);

  return {
    locked,
    usesInitialPassword: credential === null,
    lock: () => setLocked(true),
    unlock: async (password: string) => {
      const ok = await verifyPassword(password, credential);
      if (ok) setLocked(false);
      return ok;
    },
    changePassword: async (password: string) => {
      setCredential(await createCredential(password));
    },
  };
}

export type Lock = ReturnType<typeof useLock>;
