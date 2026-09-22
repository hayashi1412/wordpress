export function formatPostalCodeInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 7);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function postalCodeDigits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 7);
}

export async function lookupPostalCodeRegion(zip: string): Promise<string | null> {
  const digits = postalCodeDigits(zip);
  if (digits.length !== 7) return null;

  const res = await fetch(`/api/postal-code?zip=${digits}`, {
    headers: { Accept: "application/json" },
  });
  const body = (await res.json()) as { region: string | null; message?: string | null };
  if (!res.ok) {
    throw new Error(body.message ?? "住所の取得に失敗しました");
  }
  return body.region;
}
