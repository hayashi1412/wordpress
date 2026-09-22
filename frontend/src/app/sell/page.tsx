import { ProductListingForm } from "@/components/sell/ProductListingForm";
import { PageShell } from "@/components/layout/PageShell";

function parseListingId(raw: string | undefined): number | undefined {
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export default async function SellPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string; edit?: string; copy?: string }>;
}) {
  const { draft, edit, copy } = await searchParams;
  const editId = parseListingId(edit) ?? parseListingId(draft);
  const copyId = editId ? undefined : parseListingId(copy);

  return (
    <PageShell
      title="Sell"
      subtitle={editId ? "出品を編集" : copyId ? "出品を複製" : "商品を出品"}
      backHref="/create"
    >
      <ProductListingForm editId={editId} copyId={copyId} />
    </PageShell>
  );
}
