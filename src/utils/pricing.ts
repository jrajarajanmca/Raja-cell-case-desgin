import type { CartItem, CaseFinish, PricingConfig } from '../types/domain';

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  baseMatteInr: 499,
  baseGlossyInr: 549,
  baseGlassInr: 699,
  baseMagSafeInr: 899,
  shippingFeeInr: 60,
  freeShippingThresholdInr: 999,
  creatorPlanInr: 299,
  studioPlanInr: 799,
};

export function calculateCaseUnitPrice(
  finish: CaseFinish,
  modelBasePriceInr: number,
  pricing: PricingConfig = DEFAULT_PRICING_CONFIG,
): number {
  const modelDelta = Math.max(0, modelBasePriceInr - 499);
  switch (finish) {
    case 'matte':
      return pricing.baseMatteInr + modelDelta;
    case 'glossy':
      return pricing.baseGlossyInr + modelDelta;
    case 'tempered-glass':
      return pricing.baseGlassInr + modelDelta;
    case 'magsafe-armor':
      return pricing.baseMagSafeInr + modelDelta;
    default:
      return pricing.baseMatteInr + modelDelta;
  }
}

export function calculateOrderTotals(
  items: Pick<CartItem, 'unitPriceInr' | 'quantity'>[],
  pricing: PricingConfig = DEFAULT_PRICING_CONFIG,
): { subtotalInr: number; shippingInr: number; totalInr: number; itemCount: number } {
  let subtotalInr = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, item.unitPriceInr);
    subtotalInr += price * qty;
    itemCount += qty;
  }

  const shippingInr =
    subtotalInr === 0 || subtotalInr >= pricing.freeShippingThresholdInr
      ? 0
      : pricing.shippingFeeInr;

  return {
    subtotalInr,
    shippingInr,
    totalInr: subtotalInr + shippingInr,
    itemCount,
  };
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode.trim());
}

export function isValidIndianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '').replace(/^\+91/, '');
  return /^[6-9][0-9]{9}$/.test(cleaned);
}

export function formatModelLabel(brand: string, name: string): string {
  const b = brand.trim();
  const n = name.trim();
  if (!b) return n;
  if (n.toLowerCase().startsWith(b.toLowerCase())) return n;
  return `${b} ${n}`;
}
