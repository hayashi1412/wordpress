"use client";

interface AccountLoginPanelProps {
  mode: "login" | "register";
  email: string;
  password: string;
  name: string;
  loading: boolean;
  onModeChange: (mode: "login" | "register") => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AccountLoginPanel({
  mode,
  email,
  password,
  name,
  loading,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onNameChange,
  onSubmit,
}: AccountLoginPanelProps) {
  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-zinc-500">
        ログインして出品・購入・メッセージが利用できます
      </p>

      <div className="flex rounded-full border border-zinc-200 bg-white/[0.03] p-1">
        {(["login", "register"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onModeChange(tab)}
            className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition ${
              mode === tab
                ? "bg-[#C9A962]/20 text-[#A88632] shadow-sm"
                : "text-zinc-500 hover:text-zinc-500"
            }`}
          >
            {tab === "login" ? "ログイン" : "新規登録"}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="profile-card space-y-4 rounded-3xl border border-zinc-200 p-6">
        {mode === "register" && (
          <label className="block">
            <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
              お名前
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-[#C9A962]/40"
            />
          </label>
        )}
        <label className="block">
          <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
            メールまたはユーザー名
          </span>
          <input
            type="text"
            required
            autoComplete="username"
            placeholder="example@mail.com または eve"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-[#C9A962]/40"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
            パスワード
          </span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-[#C9A962]/40"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-[#C9A962]/90 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-[#C9A962] active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? "処理中…" : mode === "login" ? "ログイン" : "登録する"}
        </button>
        {mode === "login" && (
          <p className="pt-1 text-center text-xs text-zinc-500">
            パスワードをお忘れの方は{" "}
            <a
              href="https://nevers.me/my-account/lost-password/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#A88632] underline hover:text-[#8B6D21]"
            >
              こちらから再発行
            </a>
          </p>
        )}
      </form>
    </div>
  );
}
