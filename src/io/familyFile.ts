import type { FamilyData } from "../domain/types";
import type { ValidationResult } from "../domain/validateFamilyData";
import { parseFamilyJson } from "./parseFamilyJson";

/** 選ばれたJSONファイルを読み取り、事前検査まで行う */
export async function readFamilyFile(file: Blob): Promise<ValidationResult> {
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    // 文字化けしたまま取り込まないよう、UTF-8でなければエラーにする
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return {
      ok: false,
      issues: [
        {
          code: "invalid_format",
          path: "",
          message: "文字コードがUTF-8ではありません。",
          fix: "テキストエディタで開き、文字コードをUTF-8にして保存し直してください。",
        },
      ],
    };
  }
  return parseFamilyJson(text);
}

/** 保存用のJSONにする。人物と関係以外の項目（旧データのパスワード等）は含めない */
export function serializeFamily({ people, relations }: FamilyData): string {
  return JSON.stringify({ people, relations }, null, 2) + "\n";
}
