"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccountLoginPanel } from "@/components/account/AccountLoginPanel";
import { ProfileFeed, type ProfileFeedTab } from "@/components/account/ProfileFeed";
import { ProfileHeader } from "@/components/account/ProfileHeader";
import { PageShell } from "@/components/layout/PageShell";
import { PurchaseSheet } from "@/components/purchase/PurchaseSheet";
import { PurchaseProvider } from "@/contexts/PurchaseContext";
import { CART_UPDATED_EVENT, getCart } from "@/lib/cart";
import {
  clearSessionUser,
  clearToken,
  getCachedSessionUser,
  getToken,
  isSessionValidationCached,
  login,
  markTokenValidated,
  persistSessionFromToken,
  register,
  setToken,
  validateToken,
} from "@/lib/auth";
import { fetchUnreadNotificationCount } from "@/lib/notifications";
import { fetchLikedProducts, INTERACTION_UPDATED_EVENT } from "@/lib/product-interactions";
import { fetchMyProfile, fetchMyListings, LISTINGS_UPDATED_EVENT, uploadProfileAvatar, type UserProfile } from "@/lib/profile";
import { getProduct } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";
import type { User } from "@/types/auth";

function usernameFromUser(user: User): string {
  const saved = localStorage.getItem("user_nicename");
  if (saved?.trim()) return saved.trim();
  return user.email.split("@")[0].replace(/[^a-zA-Z0-9._]/g, "").toLowerCase() || "user";
}

function avatarLabelFromName(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "ME";
}

export function AccountClient() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedTab, setFeedTab] = useState<ProfileFeedTab>("posts");
  const [listingProducts, setListingProducts] = useState<FeedProduct[]>([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [listingsError, setListingsError] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<
    { id: number; imageUrl: string | null; title: string; href?: string }[]
  >([]);
  const [likedProducts, setLikedProducts] = useState<FeedProduct[]>([]);
  const [inboxUnread, setInboxUnread] = useState(0);
  const loadedTabsRef = useRef<Set<ProfileFeedTab>>(new Set());

  const loadSaved = useCallback(() => {
    getCart().then((cart) => {
      setSavedItems(
        cart.items.map((item) => ({
          id: item.product_id,
          imageUrl: item.product.thumbnail_url,
          title: item.product.title,
          href: "/cart",
        }))
      );
    });
  }, []);

  const loadProfileSummary = useCallback(async () => {
    const [profileResult, unread] = await Promise.allSettled([
      fetchMyProfile(),
      fetchUnreadNotificationCount(),
    ]);
    if (profileResult.status === "fulfilled") {
      setProfile(profileResult.value);
    }
    if (unread.status === "fulfilled") {
      setInboxUnread(unread.value);
    }
  }, []);

  const loadListings = useCallback(async () => {
    setListingsLoading(true);
    setListingsError(null);
    try {
      const data = await fetchMyListings();
      setListingProducts(data.items);
      loadedTabsRef.current.add("posts");
    } catch (err) {
      setListingProducts([]);
      setListingsError(
        err instanceof Error ? err.message : "出品一覧の取得に失敗しました"
      );
    } finally {
      setListingsLoading(false);
    }
  }, []);

  const loadLiked = useCallback(async () => {
    const data = await fetchLikedProducts();
    setLikedProducts(data.items);
    loadedTabsRef.current.add("likes");
  }, []);

  const loadTabData = useCallback(
    async (tab: ProfileFeedTab) => {
      if (tab === "posts") {
        await loadListings();
        return;
      }
      if (loadedTabsRef.current.has(tab)) return;
      try {
        if (tab === "likes") await loadLiked();
        if (tab === "saved") {
          loadSaved();
          loadedTabsRef.current.add("saved");
        }
      } catch {
        /* いいね・カートの失敗は握りつぶす */
      }
    },
    [loadListings, loadLiked, loadSaved]
  );

  useEffect(() => {
    const cached = getCachedSessionUser();
    if (cached && getToken()) {
      setUser(cached);
    }
    if (!getToken()) return;

    if (!isSessionValidationCached()) {
      void validateToken().then((valid) => {
        if (!valid) {
          clearToken();
          clearSessionUser();
          setUser(null);
          setProfile(null);
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadProfileSummary();
    void loadTabData(feedTab);

    const refreshListings = () => {
      loadedTabsRef.current.delete("posts");
      if (feedTab === "posts") void loadListings();
      void loadProfileSummary();
    };

    const onCartUpdated = () => {
      loadSaved();
      loadedTabsRef.current.delete("saved");
    };
    const onInteractionUpdated = () => {
      loadedTabsRef.current.delete("likes");
      if (feedTab === "likes") void loadLiked();
      void loadProfileSummary();
    };
    const onListingsUpdated = (e: Event) => {
      const productId = (e as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId && Number.isFinite(productId)) {
        void getProduct(productId)
          .then((product) => {
            setListingProducts((prev) =>
              prev.some((item) => item.id === product.id) ? prev : [product, ...prev]
            );
          })
          .catch(() => {
            /* 単品取得失敗時は一覧リロードに任せる */
          });
      }
      refreshListings();
    };
    const onPageShow = () => refreshListings();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshListings();
    };

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    window.addEventListener(INTERACTION_UPDATED_EVENT, onInteractionUpdated);
    window.addEventListener(LISTINGS_UPDATED_EVENT, onListingsUpdated);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
      window.removeEventListener(INTERACTION_UPDATED_EVENT, onInteractionUpdated);
      window.removeEventListener(LISTINGS_UPDATED_EVENT, onListingsUpdated);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user, feedTab, loadProfileSummary, loadTabData, loadSaved, loadLiked, loadListings]);

  const handleTabChange = (tab: ProfileFeedTab) => {
    setFeedTab(tab);
    void loadTabData(tab);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      if (mode === "register") {
        await register({ email, password, full_name: name || undefined });
        setMessage("登録しました。ログインしてください。");
        setMode("login");
      } else {
        const token = await login({ email, password });
        setToken(token.access_token);
        markTokenValidated();
        const nextUser = persistSessionFromToken(token, email);
        setUser(nextUser);
        loadedTabsRef.current.clear();
        setMessage(null);
        void loadProfileSummary();
        void loadTabData("posts");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "認証に失敗しました");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearToken();
    clearSessionUser();
    setUser(null);
    setProfile(null);
    loadedTabsRef.current.clear();
    setMessage("ログアウトしました");
  };

  const handleUploadAvatar = async (file: File) => {
    const updated = await uploadProfileAvatar(file);
    setProfile(updated);
    setMessage(null);
  };

  if (!user) {
    return (
      <PageShell title="Account" subtitle="マイページ" variant="tab" hideHeader>
        <AccountLoginPanel
          mode={mode}
          email={email}
          password={password}
          name={name}
          loading={loading}
          onModeChange={setMode}
          onEmailChange={setEmail}
          onPasswordChange={setPassword}
          onNameChange={setName}
          onSubmit={handleSubmit}
        />
        {message && (
          <p className="mt-4 text-center text-sm text-zinc-400">{message}</p>
        )}
      </PageShell>
    );
  }

  const displayName =
    profile?.display_name?.trim() ||
    user.full_name?.trim() ||
    user.email.split("@")[0];
  const bio = profile?.bio ?? "";
  const avatarUrl = profile?.avatar_url ?? null;
  const stats = profile?.stats;

  return (
    <PurchaseProvider>
      <PageShell title="Account" subtitle="マイページ" variant="tab" hideHeader>
        <div className="profile-page pb-2 pt-2">
          <div className="-mx-[var(--space-page-x)]">
            <div className="px-[var(--space-page-x)]">
              <ProfileHeader
                displayName={displayName}
                username={usernameFromUser(user)}
                avatarLabel={avatarLabelFromName(displayName)}
                avatarUrl={avatarUrl}
                bio={bio}
                onLogout={handleLogout}
                inboxUnread={inboxUnread}
                onUploadAvatar={handleUploadAvatar}
                stats={[
                  { label: "出品", value: stats?.listing_count ?? "—" },
                  { label: "フォロワー", value: stats?.follower_count ?? "—" },
                  { label: "フォロー中", value: stats?.following_count ?? "—" },
                ]}
              />
            </div>

            <ProfileFeed
              tab={feedTab}
              onTabChange={handleTabChange}
              savedItems={savedItems}
              likedProducts={likedProducts}
              listingProducts={listingProducts}
              listingsLoading={listingsLoading}
              listingsError={listingsError}
            />
          </div>

          {message && (
            <p className="mt-4 text-center text-sm text-zinc-400">{message}</p>
          )}
        </div>
      </PageShell>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
