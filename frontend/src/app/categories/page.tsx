import { Suspense } from "react";
import { ShopClient } from "@/components/shop/ShopClient";

export default function CategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center text-sm text-zinc-400">
          読み込み中…
        </div>
      }
    >
      <ShopClient />
    </Suspense>
  );
}
