import type {
  LoginPayload,
  RegisterPayload,
  TokenResponse,
  User,
} from "@/types/auth";

const TOKEN_KEY = "access_token";
const VALIDATION_CACHE_KEY = "auth_validated_until";
const VALIDATION_TTL_MS = 15 * 60 * 1000;

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(VALIDATION_CACHE_KEY);
  }
}

export function markTokenValidated(): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    VALIDATION_CACHE_KEY,
    String(Date.now() + VALIDATION_TTL_MS)
  );
}

export function isSessionValidationCached(): boolean {
  if (typeof window === "undefined") return false;
  const cachedUntil = sessionStorage.getItem(VALIDATION_CACHE_KEY);
  return !!cachedUntil && Date.now() < Number(cachedUntil);
}

export function getCachedSessionUser(): User | null {
  if (typeof window === "undefined") return null;
  const email = localStorage.getItem("user_email");
  if (!email) return null;
  const id = Number(localStorage.getItem("user_id") || "0");
  return {
    id: Number.isFinite(id) ? id : 0,
    email,
    full_name: localStorage.getItem("user_display_name"),
    is_active: true,
  };
}

export function persistSessionFromToken(token: TokenResponse, fallbackEmail: string): User {
  if (token.user_email) localStorage.setItem("user_email", token.user_email);
  if (token.user_display_name) {
    localStorage.setItem("user_display_name", token.user_display_name);
  }
  if (token.user_nicename) {
    localStorage.setItem("user_nicename", token.user_nicename);
  }
  if (token.user_id) {
    localStorage.setItem("user_id", String(token.user_id));
  }
  return {
    id: token.user_id ?? 0,
    email: token.user_email ?? fallbackEmail,
    full_name: token.user_display_name ?? null,
    is_active: true,
  };
}

export function clearSessionUser(): void {
  localStorage.removeItem("user_email");
  localStorage.removeItem("user_display_name");
  localStorage.removeItem("user_nicename");
  localStorage.removeItem("user_id");
}

export function authHeaders(): HeadersInit {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function login(payload: LoginPayload): Promise<TokenResponse> {
  let res: Response;
  try {
    res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "APIサーバーに接続できません。バックエンド（:3001）の起動を確認してください。"
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    let detail: string | undefined;
    if (body && typeof body === "object" && "detail" in body) {
      const raw = (body as { detail: unknown }).detail;
      if (typeof raw === "string") {
        detail = raw;
      } else if (Array.isArray(raw) && raw.length > 0) {
        const first = raw[0];
        if (first && typeof first === "object" && "msg" in first) {
          detail = String((first as { msg: unknown }).msg);
        }
      }
    }
    throw new Error(detail ?? `ログインに失敗しました（HTTP ${res.status}）`);
  }
  return res.json() as Promise<TokenResponse>;
}

export async function validateToken(): Promise<boolean> {
  const token = getToken();
  if (!token) return false;

  if (isSessionValidationCached()) {
    return true;
  }

  const res = await fetch("/api/auth/validate", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (res.ok) {
    markTokenValidated();
    return true;
  }
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(VALIDATION_CACHE_KEY);
  }
  return false;
}

const REGISTER_ERROR_MAP: Record<string, string> = {
  "Email already registered": "このメールアドレスは既に登録されています",
  "existing_user_login": "このユーザー名（ID）は既に登録されています",
  "existing_user_email": "このメールアドレスは既に登録されています",
};

function parseApiDetail(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const raw = "detail" in body ? (body as { detail: unknown }).detail : undefined;
  if (typeof raw === "string" && raw.trim()) {
    return REGISTER_ERROR_MAP[raw.trim()] ?? raw.trim();
  }
  if (Array.isArray(raw) && raw.length > 0) {
    const first = raw[0];
    if (first && typeof first === "object" && "msg" in first) {
      return String((first as { msg: unknown }).msg);
    }
  }
  if ("message" in body && typeof (body as { message: unknown }).message === "string") {
    return (body as { message: string }).message;
  }
  return undefined;
}

export async function register(payload: RegisterPayload): Promise<User> {
  const res = await fetch("/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = parseApiDetail(body);
    throw new Error(detail ?? `登録に失敗しました（HTTP ${res.status}）`);
  }
  return res.json() as Promise<User>;
}

export async function getMe(): Promise<User> {
  const res = await fetch("/api/v1/auth/me", { headers: authHeaders() });
  if (!res.ok) throw new Error("ユーザー情報を取得できません");
  return res.json() as Promise<User>;
}
