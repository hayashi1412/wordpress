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
import { fetchMyProfile, fetchMyListings, LISTINGS_UPDATED_EVENT, updateMyProfile, uploadProfileAvatar, type UserProfile } from "@/lib/profile";
import { fetchMyPosts, POSTS_UPDATED_EVENT, type CreatorPost } from "@/lib/posts";
import { getProduct } from "@/lib/products";
import type { FeedProduct } from "@/types/feed";
import type { User } from "@/types/auth";

const PENDING_DISPLAY_NAME_KEY = "nevers_pending_display_name";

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
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedTab, setFeedTab] = useState<ProfileFeedTab>("posts");
  const [listingProducts, setListingProducts] = useState<FeedProduct[]>([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [listingsError, setListingsError] = useState<string | null>(null);
  const [contentPosts, setContentPosts] = useState<CreatorPost[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<
    { id: number; imageUrl: string | null; title: string; href?: string }[]
  >([]);
  const [likedProducts, setLikedProducts] = useState<FeedProduct[]>([]);
  const [inboxUnread, setInboxUnread] = useState(0);
  const loadedTabsRef = useRef<Set<ProfileFeedTab>>(new Set());
  const lastDataRefreshRef = useRef(0);
  const DATA_REFRESH_DEBOUNCE_MS = 30_000;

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
      let nextProfile = profileResult.value;
      const pendingName =
        typeof window !== "undefined"
          ? localStorage.getItem(PENDING_DISPLAY_NAME_KEY)?.trim()
          : "";
      if (pendingName && !nextProfile.display_name?.trim()) {
        try {
          nextProfile = await updateMyProfile({ display_name: pendingName });
          localStorage.setItem("user_display_name", pendingName);
        } catch {
          /* ignore sync error */
        }
        localStorage.removeItem(PENDING_DISPLAY_NAME_KEY);
      }
      setProfile(nextProfile);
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

  const loadContentPosts = useCallback(async () => {
    setContentLoading(true);
    setContentError(null);
    try {
      const data = await fetchMyPosts();
      setContentPosts(data.items);
      loadedTabsRef.current.add("content");
    } catch (err) {
      setContentPosts([]);
      setContentError(
        err instanceof Error ? err.message : "投稿一覧の取得に失敗しました"
      );
    } finally {
      setContentLoading(false);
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
      if (tab === "content") {
        await loadContentPosts();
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
    [loadListings, loadContentPosts, loadLiked, loadSaved]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    if (
      requestedTab === "posts" ||
      requestedTab === "content" ||
      requestedTab === "likes" ||
      requestedTab === "saved"
    ) {
      setFeedTab(requestedTab);
    }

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

    const refreshContentPosts = () => {
      loadedTabsRef.current.delete("content");
      if (feedTab === "content") void loadContentPosts();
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
      const detail = (e as CustomEvent<{ productId?: number; deleted?: boolean }>).detail;
      const productId = detail?.productId;
      if (productId && Number.isFinite(productId)) {
        if (detail?.deleted) {
          setListingProducts((prev) => prev.filter((item) => item.id !== productId));
        } else {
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
      }
      refreshListings();
    };
    const onPostsUpdated = () => refreshContentPosts();
    const maybeRefreshData = () => {
      if (Date.now() - lastDataRefreshRef.current < DATA_REFRESH_DEBOUNCE_MS) return;
      lastDataRefreshRef.current = Date.now();
      refreshListings();
      refreshContentPosts();
    };
    const onPageShow = () => maybeRefreshData();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") maybeRefreshData();
    };

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    window.addEventListener(INTERACTION_UPDATED_EVENT, onInteractionUpdated);
    window.addEventListener(LISTINGS_UPDATED_EVENT, onListingsUpdated);
    window.addEventListener(POSTS_UPDATED_EVENT, onPostsUpdated);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
      window.removeEventListener(INTERACTION_UPDATED_EVENT, onInteractionUpdated);
      window.removeEventListener(LISTINGS_UPDATED_EVENT, onListingsUpdated);
      window.removeEventListener(POSTS_UPDATED_EVENT, onPostsUpdated);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user, feedTab, loadProfileSummary, loadTabData, loadSaved, loadLiked, loadListings, loadContentPosts]);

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
        await register({ email, password, full_name: name.trim() || undefined });
        if (name.trim()) {
          localStorage.setItem(PENDING_DISPLAY_NAME_KEY, name.trim());
        }
        setMessage({
          type: "ok",
          text: "登録しました。続けてログインしてください。",
        });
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
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "認証に失敗しました",
      });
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
    setMessage({ type: "ok", text: "ログアウトしました" });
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
          <p
            role={message.type === "err" ? "alert" : "status"}
            className={`mt-4 rounded-xl border px-4 py-3 text-center text-sm font-medium ${
              message.type === "ok"
                ? "border-[#C9A962]/40 bg-[#f5f0e6] text-[#8B6D21]"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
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
      <PageShell title="Account" subtitle="マイページ" variant="tab" hideHeader flush>
        <div className="profile-page pt-[var(--space-page-y)]">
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
                  { label: "投稿", value: stats?.post_count ?? "—" },
                  { label: "フォロワー", value: stats?.follower_count ?? "—" },
                ]}
              />
          </div>

          <ProfileFeed
            tab={feedTab}
            onTabChange={handleTabChange}
            savedItems={savedItems}
            likedProducts={likedProducts}
            listingProducts={listingProducts}
            contentPosts={contentPosts}
            listingsLoading={listingsLoading}
            listingsError={listingsError}
            contentLoading={contentLoading}
            contentError={contentError}
            onContentRefresh={() => {
              void loadContentPosts();
              void loadProfileSummary();
            }}
          />
        </div>

        {message && (
          <p
            role={message.type === "err" ? "alert" : "status"}
            className={`mx-[var(--space-page-x)] mt-4 rounded-xl border px-4 py-3 text-center text-sm font-medium ${
              message.type === "ok"
                ? "border-[#C9A962]/40 bg-[#f5f0e6] text-[#8B6D21]"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
        )}
      </PageShell>
      <PurchaseSheet />
    </PurchaseProvider>
  );
}
