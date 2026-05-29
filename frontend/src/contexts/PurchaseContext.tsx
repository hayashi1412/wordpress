"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { FeedProduct } from "@/types/feed";

interface PurchaseContextValue {
  product: FeedProduct | null;
  isOpen: boolean;
  openPurchase: (product: FeedProduct) => void;
  closePurchase: () => void;
}

const PurchaseContext = createContext<PurchaseContextValue | null>(null);

export function PurchaseProvider({ children }: { children: ReactNode }) {
  const [product, setProduct] = useState<FeedProduct | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openPurchase = useCallback((p: FeedProduct) => {
    setProduct(p);
    setIsOpen(true);
  }, []);

  const closePurchase = useCallback(() => {
    setIsOpen(false);
    window.setTimeout(() => setProduct(null), 320);
  }, []);

  const value = useMemo(
    () => ({ product, isOpen, openPurchase, closePurchase }),
    [product, isOpen, openPurchase, closePurchase]
  );

  return (
    <PurchaseContext.Provider value={value}>{children}</PurchaseContext.Provider>
  );
}

export function usePurchase() {
  const ctx = useContext(PurchaseContext);
  if (!ctx) {
    throw new Error("usePurchase must be used within PurchaseProvider");
  }
  return ctx;
}
