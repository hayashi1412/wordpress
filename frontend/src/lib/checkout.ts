import { apiUrl } from "@/lib/api-config";

/** FastAPI POST /api/checkout → Stripe Checkout URL */

export interface CheckoutSessionResponse {
  checkout_url: string;
  session_id: string;
}

function formatApiError(body: unknown, status: number): string {
  if (!body || typeof body !== "object") {
    return `決済の開始に失敗しました（HTTP ${status}）`;
  }
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msgs = detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String((item as { msg: string }).msg)
          : null
      )
      .filter(Boolean);
    if (msgs.length) return msgs.join(" / ");
  }
  return `決済の開始に失敗しました（HTTP ${status}）`;
}

export async function createCheckoutSession(params: {
  product_id: number;
  quantity?: number;
  success_url?: string;
  cancel_url?: string;
}): Promise<CheckoutSessionResponse> {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const res = await fetch(apiUrl("/api/checkout"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      product_id: params.product_id,
      quantity: params.quantity ?? 1,
      success_url:
        params.success_url ??
        `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: params.cancel_url ?? `${origin}/checkout/cancel`,
    }),
  });

  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(formatApiError(body, res.status));
  }

  const data = body as CheckoutSessionResponse;
  if (!data.checkout_url) {
    throw new Error("Stripe の決済 URL を取得できませんでした");
  }

  return data;
}

/** 決済ページへ遷移（成功時はページを離れるため resolve しないことが多い） */
export async function redirectToStripeCheckout(
  productId: number,
  quantity = 1
): Promise<void> {
  const { checkout_url } = await createCheckoutSession({
    product_id: productId,
    quantity,
  });
  window.location.href = checkout_url;
}
