import { PageShell } from "@/components/layout/PageShell";

export default function ShippingPage() {
  return (
    <PageShell title="Shipping" subtitle="配送・送料" showFooter>
      <div className="space-y-6 text-sm leading-relaxed text-zinc-400">
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-base font-semibold text-zinc-900">送料</h2>
          <p className="mt-2">
            送料は商品ごとに設定されています。各商品ページに表示されている金額が適用されます。
            送料無料の商品もあります。決済時（Stripe）に商品代金と送料が合算されます。
          </p>
        </section>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-base font-semibold text-zinc-900">発送までの日数</h2>
          <p className="mt-2">
            ご入金確認後、通常 3〜7 営業日以内に発送いたします。
            受注生産・一点物の場合は商品ページの記載を優先します。
          </p>
        </section>
        <section className="glass-panel rounded-2xl p-5">
          <h2 className="text-base font-semibold text-zinc-900">配送方法</h2>
          <p className="mt-2">
            ヤマト運輸・日本郵便等、商品サイズに応じて最適な方法でお届けします。
            追跡番号は発送完了後にメールでお知らせします。
          </p>
        </section>
      </div>
    </PageShell>
  );
}
