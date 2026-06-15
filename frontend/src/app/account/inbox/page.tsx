import { InboxClient } from "@/components/account/InboxClient";
import { PageShell } from "@/components/layout/PageShell";

export default function InboxPage() {
  return (
    <PageShell title="Inbox" subtitle="通知・メッセージ" backHref="/account" variant="tab">
      <InboxClient />
    </PageShell>
  );
}
