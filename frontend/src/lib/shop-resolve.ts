import { apiUrl } from "@/lib/api-config";
import { backendUrl, fetchBackend } from "@/lib/api-backend";

export interface ResolvedShopUser {
  id: number;
  user_nicename: string;
  display_name: string | null;
  avatar_url?: string | null;
}

function normalizeNicename(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

export function parseShopRouteSlug(raw: string): { kind: "id"; shopId: number } | { kind: "nicename"; nicename: string } | null {
  const slug = raw.trim();
  if (!slug) return null;

  if (/^\d+$/.test(slug)) {
    const shopId = Number.parseInt(slug, 10);
    if (Number.isFinite(shopId) && shopId > 0) {
      return { kind: "id", shopId };
    }
    return null;
  }

  const nicename = normalizeNicename(slug);
  if (!nicename || !/^[a-z0-9_-]+$/i.test(nicename)) {
    return null;
  }

  return { kind: "nicename", nicename };
}

export async function resolveShopUserByNicename(nicename: string): Promise<ResolvedShopUser | null> {
  const normalized = normalizeNicename(nicename);
  if (!normalized) return null;

  try {
    return await fetchBackend<ResolvedShopUser>(
      `/api/users/by-nicename/${encodeURIComponent(normalized)}`
    );
  } catch {
    return null;
  }
}

export async function resolveShopUserById(userId: number): Promise<ResolvedShopUser | null> {
  try {
    return await fetchBackend<ResolvedShopUser>(`/api/users/by-id/${userId}`);
  } catch {
    return null;
  }
}

export async function resolveShopRoute(raw: string): Promise<{ shopId: number; userNicename?: string } | null> {
  const parsed = parseShopRouteSlug(raw);
  if (!parsed) return null;

  if (parsed.kind === "id") {
    const user = await resolveShopUserById(parsed.shopId);
    return {
      shopId: parsed.shopId,
      userNicename: user?.user_nicename,
    };
  }

  const user = await resolveShopUserByNicename(parsed.nicename);
  if (!user) return null;

  return {
    shopId: user.id,
    userNicename: user.user_nicename || parsed.nicename,
  };
}

/** クライアント側で nicename → shopId を解決 */
export async function resolveShopUserClient(nicename: string): Promise<ResolvedShopUser | null> {
  const normalized = normalizeNicename(nicename);
  if (!normalized) return null;

  const res = await fetch(
    apiUrl(`/api/users/by-nicename/${encodeURIComponent(normalized)}`),
    { headers: { Accept: "application/json" } }
  );
  if (!res.ok) return null;
  return res.json() as Promise<ResolvedShopUser>;
}

export { backendUrl };
