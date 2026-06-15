import { Suspense } from "react";
import { SearchClient } from "./SearchClient";

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <main className="flex h-full items-center justify-center bg-zinc-950 text-zinc-500">
          読み込み中…
        </main>
      }
    >
      <SearchClient />
    </Suspense>
  );
}
