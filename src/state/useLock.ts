import { useState } from "react";
import { createCredential, verifyPassword, type Credential } from "./password";

/** 閲覧ロックの状態。起動時は必ずロック中 */
export function useLock(
  credential: Credential | null,
  saveCredential: (credential: Credential) => Promise<void>,
) {
  const [locked, setLocked] = useState(true);

  return {
    locked,
    usesInitialPassword: credential === null,
    lock: () => setLocked(true),
    unlock: async (password: string) => {
      const ok = await verifyPassword(password, credential);
      if (ok) setLocked(false);
      return ok;
    },
    changePassword: async (password: string) =>
      saveCredential(await createCredential(password)),
  };
}
