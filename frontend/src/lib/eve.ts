import { apiUrl } from "@/lib/api-config";



/** Eve 公式アカウント（WordPress user_nicename） */

export const EVE_USERNAME = "eve";



export const EVE_SHOP_PATH = `/shop/${EVE_USERNAME}` as const;

export const EVE_MESSAGE_PATH = `/shop/${EVE_USERNAME}/message` as const;



export const EVE_LABEL = "Eve相談";

export const EVE_LABEL_SHORT = "相談";



export interface EveProfile {

  id: number;

  user_nicename: string;

  display_name: string | null;

  avatar_url: string | null;

}



let eveProfileCache: EveProfile | null | undefined;



export function isEveMessageRoute(pathname: string): boolean {

  return (

    pathname === EVE_MESSAGE_PATH ||

    pathname.startsWith(`${EVE_SHOP_PATH}/message`)

  );

}



export function formatShopHandle(nicename: string): string {

  return `@${nicename.replace(/^@/, "")}`;

}



export const EVE_SHOP_HANDLE = formatShopHandle(EVE_USERNAME);



/** Eve プロフィール（avatar 含む）— クライアント側キャッシュ */

export async function fetchEveProfile(): Promise<EveProfile | null> {

  if (eveProfileCache !== undefined) {

    return eveProfileCache;

  }



  try {

    const res = await fetch(

      apiUrl(`/api/users/by-nicename/${encodeURIComponent(EVE_USERNAME)}`),

      { headers: { Accept: "application/json" } }

    );

    if (!res.ok) {

      eveProfileCache = null;

      return null;

    }

    eveProfileCache = (await res.json()) as EveProfile;

    return eveProfileCache;

  } catch {

    eveProfileCache = null;

    return null;

  }

}

