import { GiftClaimClient } from "@/components/gift/GiftClaimClient";
import { PageShell } from "@/components/layout/PageShell";

interface PageProps {
  params: Promise<{ token: string }>;
}

export default async function GiftClaimPage({ params }: PageProps) {
  const { token } = await params;

  return (
    <PageShell title="Gift" subtitle="ギフトを受け取る" variant="tab">
      <GiftClaimClient token={token} />
    </PageShell>
  );
}
