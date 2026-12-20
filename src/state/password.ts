// 誤操作防止のためのロックであり、データを暗号化して守るものではない（仕様書 4章 7）

/** 仕様書で公開している初期パスワード */
export const INITIAL_PASSWORD = "1234";
export const MIN_PASSWORD_LENGTH = 4;

/** パスワードの照合に使う値（どちらもBase64）。パスワードそのものは保存しない */
export interface Credential {
  salt: string;
  hash: string;
}

const ITERATIONS = 100_000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function derive(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: encoder.encode(salt),
      iterations: ITERATIONS,
    },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

export async function createCredential(password: string): Promise<Credential> {
  const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(password, salt) };
}

/** credential が null のときは、初期パスワードのままとみなす */
export async function verifyPassword(
  password: string,
  credential: Credential | null,
): Promise<boolean> {
  if (!credential) return password === INITIAL_PASSWORD;
  return (await derive(password, credential.salt)) === credential.hash;
}

/** 新しいパスワードの問題点を返す。問題がなければ null */
export function findPasswordProblem(
  password: string,
  confirmation: string,
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `${MIN_PASSWORD_LENGTH}文字以上で入力してください。`;
  }
  if (password === INITIAL_PASSWORD) {
    return "初期パスワードとは別のものにしてください。";
  }
  if (password !== confirmation) {
    return "確認用のパスワードが一致しません。";
  }
  return null;
}
