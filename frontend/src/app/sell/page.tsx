import { ProductListingForm } from "@/components/sell/ProductListingForm";
import { PageShell } from "@/components/layout/PageShell";

export default function SellPage() {
  return (
    <PageShell title="Sell" subtitle="商品を出品" backHref="/account">
      <p className="mb-6 text-sm leading-relaxed text-zinc-400">
        入力内容は WordPress（WooCommerce）に登録され、フィードに反映されます。
      </p>
      <ProductListingForm />
    </PageShell>
  );
}
