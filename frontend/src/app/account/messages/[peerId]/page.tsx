import { UserMessageClient } from "@/components/messages/UserMessageClient";
import { PageShell } from "@/components/layout/PageShell";

interface PageProps {
  params: Promise<{ peerId: string }>;
}

export default async function UserMessagePage({ params }: PageProps) {
  const { peerId } = await params;
  const id = Number(peerId);

  return (
    <PageShell title="Messages" subtitle="メッセージ" variant="tab">
      {Number.isFinite(id) && id > 0 ? (
        <UserMessageClient peerUserId={id} />
      ) : (
        <p className="text-sm text-rose-300">無効なユーザー ID です</p>
      )}
    </PageShell>
  );
}
