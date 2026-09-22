import { GiftsSentClient } from "@/components/account/GiftsSentClient";
import { PageShell } from "@/components/layout/PageShell";

export default function GiftsSentPage() {
  return (
    <PageShell title="Gifts" subtitle="送ったギフト" backHref="/account" variant="tab">
      <GiftsSentClient />
    </PageShell>
  );
}
