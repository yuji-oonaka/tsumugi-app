import { fillAddedFields } from "../domain/addedFields";
import {
  validateFamilyData,
  type ValidationResult,
} from "../domain/validateFamilyData";

/** JSON文字列を読み取り、事前検査まで行う。保存済みデータには触れない。 */
export function parseFamilyJson(text: string): ValidationResult {
  let input: unknown;
  try {
    // Windowsのエディタ等が付けるBOMを除く
    input = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return {
      ok: false,
      issues: [
        {
          code: "invalid_format",
          path: "",
          message: "家系図ファイルとして読み取れません。",
          fix: "ファイルが壊れていないか、カンマや括弧の抜けがないか確認してください。",
        },
      ],
    };
  }
  // 後から加えた項目がない、以前の版のファイルや控えも開けるようにする
  return validateFamilyData(fillAddedFields(input));
}
