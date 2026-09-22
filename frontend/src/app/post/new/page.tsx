import { Suspense } from "react";
import { PostCreateForm } from "@/components/post/PostCreateForm";
import { PageShell } from "@/components/layout/PageShell";

export default function NewPostPage() {
  return (
    <PageShell title="Post" subtitle="投稿を作成" backHref="/create">
      <Suspense
        fallback={
          <p className="py-8 text-center text-sm text-zinc-400">読み込み中…</p>
        }
      >
        <PostCreateForm />
      </Suspense>
    </PageShell>
  );
}
