import { ProductListingForm } from "@/components/sell/ProductListingForm";
import { PageShell } from "@/components/layout/PageShell";

export default function SellPage() {
  return (
    <PageShell title="Sell" subtitle="商品を出品" backHref="/account">
      <ProductListingForm />
    </PageShell>
  );
}
