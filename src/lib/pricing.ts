import { eligibilityReason, getProduct } from "@/lib/catalog";
import type { Currency, Opening, SceneRevision } from "@/lib/scene";

export interface PriceRange {
  low: number;
  high: number;
}

export interface EstimateLine extends PriceRange {
  openingId: string;
  label: string;
  productName: string | null;
}

export interface Estimate {
  lines: EstimateLine[];
  total: PriceRange;
  unpriced: string[];
}

export function estimateOpening(opening: Opening, currency: Currency): PriceRange | null {
  const product = getProduct(opening.productId);
  if (!product || eligibilityReason(opening, product)) return null;

  const area = (opening.widthMm * opening.heightMm) / 1_000_000;
  const sizeFactor = Math.max(0.55, area / product.baseArea);
  const gridFactor = opening.grid === "colonial" ? 1.09 : opening.grid === "prairie" ? 1.06 : 1;
  const glassFactor = opening.glass === "low-e" ? 1.08 : opening.glass === "laminated" ? 1.12 : 1;
  const hardwareAddition = opening.hardware === "standard" ? 0 : currency === "USD" ? 85 : 115;
  const finishFactor = opening.exteriorFinish === "oak" || opening.interiorFinish === "oak" ? 1.07 : 1;
  const factor = sizeFactor * gridFactor * glassFactor * finishFactor;
  const base = product.prices[currency];

  return {
    low: Math.round(base.low * factor + hardwareAddition),
    high: Math.round(base.high * factor + hardwareAddition),
  };
}

export function estimateProject(revision: SceneRevision, currency: Currency): Estimate {
  const lines: EstimateLine[] = [];
  const unpriced: string[] = [];
  let low = 0;
  let high = 0;

  for (const opening of revision.openings) {
    const range = estimateOpening(opening, currency);
    const product = getProduct(opening.productId);
    if (!range) {
      unpriced.push(opening.id);
      continue;
    }
    low += range.low;
    high += range.high;
    lines.push({
      openingId: opening.id,
      label: `${opening.shortId} · ${opening.label}`,
      productName: product?.name ?? null,
      low: range.low,
      high: range.high,
    });
  }

  return { lines, total: { low, high }, unpriced };
}

export function formatMoney(value: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === "CAD" ? "en-CA" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatRange(range: PriceRange, currency: Currency): string {
  return `${formatMoney(range.low, currency)}–${formatMoney(range.high, currency)}`;
}
