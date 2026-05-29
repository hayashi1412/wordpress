import type {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  User,
} from "@/types/auth";

const TOKEN_KEY = "access_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function authHeaders(): HeadersInit {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** WordPress JWT 認証（FastAPI → WP /wp-json/jwt-auth/v1/token） */
export async function login(payload: LoginPayload): Promise<TokenResponse> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail =
      typeof body?.detail === "string"
        ? body.detail
        : "ログインに失敗しました";
    throw new Error(detail);
  }
  return res.json() as Promise<TokenResponse>;
}

export async function validateToken(): Promise<boolean> {
  const token = getToken();
  if (!token) return false;
  const res = await fetch("/api/auth/validate", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  return res.ok;
}

/** ローカル DB 登録（従来の v1 API） */
export async function register(payload: RegisterPayload): Promise<User> {
  const res = await fetch("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("登録に失敗しました");
  return res.json() as Promise<User>;
}

export async function getMe(): Promise<User> {
  const res = await fetch("/api/v1/auth/me", { headers: authHeaders() });
  if (!res.ok) throw new Error("ユーザー情報を取得できません");
  return res.json() as Promise<User>;
}
