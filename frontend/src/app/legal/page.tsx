import { PageShell } from "@/components/layout/PageShell";

export default function LegalPage() {
  return (
    <PageShell title="Legal" subtitle="特定商取引法に基づく表記" showFooter>
      <div className="space-y-4 text-sm leading-relaxed text-zinc-400">
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="font-semibold text-zinc-200">販売業者</h2>
          <p className="mt-2">NEVERS（デモ EC サイト）</p>
        </section>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="font-semibold text-zinc-200">お支払い方法</h2>
          <p className="mt-2">クレジットカード、銀行振込（実装予定）</p>
        </section>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="font-semibold text-zinc-200">返品・交換</h2>
          <p className="mt-2">
            未使用・未開封の商品に限り、到着後 7 日以内にご連絡いただいた場合に対応いたします。
            一点物・アート作品は原則として返品不可の場合があります。
          </p>
        </section>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="font-semibold text-zinc-200">個人情報の取扱い</h2>
          <p className="mt-2">
            お客様の個人情報は、注文処理・発送・サポート目的のみに使用し、第三者に提供しません。
          </p>
        </section>
      </div>
    </PageShell>
  );
}
