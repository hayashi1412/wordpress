import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export default function ContactPage() {
  return (
    <PageShell title="Contact" subtitle="お問い合わせ" showFooter>
      <div className="space-y-6 text-sm leading-relaxed text-zinc-400">
        <p>
          ご注文・商品・配送に関するお問い合わせは、下記フォームまたはメールにて承ります。
        </p>
        <form className="glass-panel space-y-4 rounded-2xl p-5">
          <label className="block">
            <span className="text-xs text-zinc-500">お名前</span>
            <input
              type="text"
              name="name"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-zinc-100 outline-none focus:border-[#C9A962]/40"
            />
          </label>
          <label className="block">
            <span className="text-xs text-zinc-500">メールアドレス</span>
            <input
              type="email"
              name="email"
              className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-zinc-100 outline-none focus:border-[#C9A962]/40"
            />
          </label>
          <label className="block">
            <span className="text-xs text-zinc-500">お問い合わせ内容</span>
            <textarea
              name="message"
              rows={5}
              className="mt-1 w-full resize-none rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-zinc-100 outline-none focus:border-[#C9A962]/40"
            />
          </label>
          <button
            type="button"
            className="w-full rounded-full border border-[#C9A962]/40 bg-[#C9A962]/20 py-3 text-sm font-semibold text-[#E8D5A3]"
          >
            送信（デモ）
          </button>
          <p className="text-xs text-zinc-600">
            ※ 送信機能はバックエンド連携後に有効化します。お急ぎの場合は{" "}
            <Link href="https://nevers.me" className="text-[#C9A962] hover:underline">
              nevers.me
            </Link>{" "}
            もご利用ください。
          </p>
        </form>
      </div>
    </PageShell>
  );
}
