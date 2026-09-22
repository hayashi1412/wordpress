export function formatShippingFeeLabel(shippingFee?: number | null): string {
  const fee = shippingFee ?? 0;
  if (fee <= 0) return "送料無料";
  return `送料 ¥${fee.toLocaleString()}`;
}

export function lineTotalWithShipping(
  price: number,
  quantity: number,
  shippingFee?: number | null
): number {
  const fee = shippingFee ?? 0;
  return price * quantity + (fee > 0 ? fee : 0);
}
