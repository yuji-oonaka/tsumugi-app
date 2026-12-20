import { useCallback, useRef, useState } from "react";
import { serializeSettings, type Settings } from "./settings";
import type { Storage } from "./storage";

/** 設定の保持と保存。保存に失敗した変更は元に戻し、例外を投げる */
export function useSettings(initial: Settings, storage: Storage) {
  const [settings, setSettings] = useState(initial);
  // 続けて変更したときに、直前の変更を失わないよう最新値を持つ
  const latest = useRef(initial);

  const update = useCallback(
    async (patch: Partial<Settings>) => {
      const previous = latest.current;
      const apply = (changes: Partial<Settings>) => {
        latest.current = { ...latest.current, ...changes };
        setSettings(latest.current);
      };
      apply(patch);
      try {
        await storage.saveSettings(serializeSettings(latest.current));
      } catch (error) {
        const keys = Object.keys(patch) as (keyof Settings)[];
        apply(Object.fromEntries(keys.map((key) => [key, previous[key]])));
        throw error;
      }
    },
    [storage],
  );

  return [settings, update] as const;
}
