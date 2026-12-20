import { describe, expect, it } from "vitest";
import {
  createCredential,
  findPasswordProblem,
  INITIAL_PASSWORD,
  verifyPassword,
} from "./password";

describe("verifyPassword", () => {
  it("変更前は初期パスワードだけを受け付ける", async () => {
    expect(await verifyPassword(INITIAL_PASSWORD, null)).toBe(true);
    expect(await verifyPassword("", null)).toBe(false);
  });

  it("変更後は新しいパスワードだけを受け付ける", async () => {
    const credential = await createCredential("あたらしい鍵");
    expect(await verifyPassword("あたらしい鍵", credential)).toBe(true);
    expect(await verifyPassword(INITIAL_PASSWORD, credential)).toBe(false);
  });
});

describe("findPasswordProblem", () => {
  it("短すぎる・初期値のまま・確認の不一致を指摘する", () => {
    expect(findPasswordProblem("abc", "abc")).toContain("4文字以上");
    expect(findPasswordProblem("1234", "1234")).toContain("初期パスワード");
    expect(findPasswordProblem("abcd", "abce")).toContain("一致しません");
    expect(findPasswordProblem("abcd", "abcd")).toBeNull();
  });
});
