"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageShell } from "@/components/layout/PageShell";
import { clearToken, getToken, login, register, setToken, validateToken } from "@/lib/auth";
import type { User } from "@/types/auth";

export function AccountClient() {
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!getToken()) return;
    validateToken().then((valid) => {
      if (!valid) {
        clearToken();
        return;
      }
      const savedEmail = localStorage.getItem("user_email");
      if (savedEmail) {
        setUser({
          id: 0,
          email: savedEmail,
          full_name: localStorage.getItem("user_display_name"),
          is_active: true,
        });
      }
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      if (mode === "register") {
        await register({ email, password, full_name: name || undefined });
        setMessage("登録しました。ログインしてください。");
        setMode("login");
      } else {
        const token = await login({ email, password });
        setToken(token.access_token);
        if (token.user_email) localStorage.setItem("user_email", token.user_email);
        if (token.user_display_name) {
          localStorage.setItem("user_display_name", token.user_display_name);
        }
        setUser({
          id: 0,
          email: token.user_email ?? email,
          full_name: token.user_display_name ?? null,
          is_active: true,
        });
        setMessage(null);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "認証に失敗しました");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearToken();
    localStorage.removeItem("user_email");
    localStorage.removeItem("user_display_name");
    setUser(null);
    setMessage("ログアウトしました");
  };

  return (
    <PageShell title="Account" subtitle="マイページ" showFooter>
      {user ? (
        <div className="space-y-4">
          <div className="glass-panel rounded-2xl p-5">
            <p className="text-sm text-zinc-500">ログイン中</p>
            <p className="mt-1 font-semibold text-zinc-100">{user.email}</p>
            {user.full_name && (
              <p className="text-sm text-zinc-400">{user.full_name}</p>
            )}
          </div>
          <Link
            href="/sell"
            className="glass-panel block rounded-2xl px-4 py-4 text-sm font-medium text-zinc-200 hover:bg-white/[0.12]"
          >
            商品を出品 →
          </Link>
          <Link
            href="/cart"
            className="glass-panel block rounded-2xl px-4 py-4 text-sm font-medium text-zinc-200 hover:bg-white/[0.12]"
          >
            ショッピングバッグ →
          </Link>
          <Link
            href="/orders"
            className="glass-panel block rounded-2xl px-4 py-4 text-sm font-medium text-zinc-200 hover:bg-white/[0.12]"
          >
            注文履歴（準備中）→
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-full border border-white/20 py-3 text-sm text-zinc-300 hover:bg-white/10"
          >
            ログアウト
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex rounded-full border border-white/15 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                mode === "login" ? "bg-white/15 text-[#E8D5A3]" : "text-zinc-500"
              }`}
            >
              ログイン
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                mode === "register" ? "bg-white/15 text-[#E8D5A3]" : "text-zinc-500"
              }`}
            >
              新規登録
            </button>
          </div>
          <form onSubmit={handleSubmit} className="glass-panel space-y-4 rounded-2xl p-5">
            {mode === "register" && (
              <label className="block">
                <span className="text-xs text-zinc-500">お名前</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-zinc-100"
                />
              </label>
            )}
            <label className="block">
              <span className="text-xs text-zinc-500">メール</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-zinc-100"
              />
            </label>
            <label className="block">
              <span className="text-xs text-zinc-500">パスワード</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-zinc-100"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full border border-[#C9A962]/40 bg-[#C9A962]/20 py-3 text-sm font-semibold text-[#E8D5A3] disabled:opacity-50"
            >
              {loading ? "処理中…" : mode === "login" ? "ログイン" : "登録する"}
            </button>
          </form>
        </>
      )}
      {message && (
        <p className="mt-4 text-center text-sm text-zinc-400">{message}</p>
      )}
    </PageShell>
  );
}
