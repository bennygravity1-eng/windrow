import type { Currency, Opening, OpeningType } from "@/lib/scene";

export interface Finish {
  id: string;
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  name: string;
  family: string;
  type: OpeningType;
  kind: Opening["kind"];
  series: "Essential" | "Studio" | "Heritage";
  description: string;
  minWidthMm: number;
  maxWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  baseArea: number;
  prices: Record<Currency, { low: number; high: number }>;
}

export const FINISHES: Finish[] = [
  { id: "chalk", name: "Chalk white", hex: "#E8E7E1" },
  { id: "linen", name: "Warm linen", hex: "#C9BBA6" },
  { id: "bronze", name: "Dark bronze", hex: "#3E3A32" },
  { id: "ink", name: "Ink black", hex: "#202422" },
  { id: "oak", name: "Natural oak", hex: "#9A714C" },
];

export const GRIDS = [
  { id: "none", name: "No grids" },
  { id: "colonial", name: "Colonial" },
  { id: "prairie", name: "Prairie" },
];

export const HARDWARE = [
  { id: "standard", name: "Standard" },
  { id: "satin", name: "Satin nickel" },
  { id: "black", name: "Matte black" },
];

const TYPE_CONFIG: Array<{
  family: string;
  type: OpeningType;
  kind: Opening["kind"];
  width: [number, number];
  height: [number, number];
  area: number;
  usd: [number, number];
  cad: [number, number];
}> = [
  { family: "Casement", type: "casement", kind: "window", width: [450, 1800], height: [450, 2400], area: 1.5, usd: [520, 760], cad: [710, 1040] },
  { family: "Double hung", type: "double-hung", kind: "window", width: [500, 1600], height: [700, 2400], area: 1.7, usd: [560, 820], cad: [770, 1120] },
  { family: "Slider", type: "slider", kind: "window", width: [700, 2600], height: [500, 1800], area: 1.8, usd: [590, 850], cad: [810, 1160] },
  { family: "Fixed", type: "fixed", kind: "window", width: [400, 3000], height: [400, 2400], area: 2.1, usd: [480, 720], cad: [660, 980] },
  { family: "Awning", type: "awning", kind: "window", width: [500, 1800], height: [400, 1400], area: 1.1, usd: [500, 740], cad: [680, 1010] },
  { family: "Picture", type: "picture", kind: "window", width: [900, 3600], height: [700, 2600], area: 2.8, usd: [680, 980], cad: [930, 1340] },
  { family: "Bay / bow", type: "bay", kind: "window", width: [1500, 4200], height: [800, 2400], area: 3.4, usd: [1450, 2200], cad: [1980, 3010] },
  { family: "Entry", type: "entry", kind: "door", width: [750, 1300], height: [1900, 2500], area: 2.3, usd: [1350, 2100], cad: [1850, 2870] },
  { family: "French", type: "french", kind: "door", width: [1000, 2200], height: [1900, 2500], area: 3.1, usd: [1850, 2800], cad: [2530, 3830] },
  { family: "Sliding patio", type: "patio", kind: "sliding-door", width: [1400, 3600], height: [1900, 2500], area: 4.8, usd: [1750, 2650], cad: [2390, 3620] },
];

const SERIES = [
  { name: "Essential" as const, multiplier: 0.85, description: "Clean profiles and practical everyday finishes." },
  { name: "Studio" as const, multiplier: 1.15, description: "Slim frames, refined glass, and a contemporary palette." },
  { name: "Heritage" as const, multiplier: 1.55, description: "Premium materials and detailed architectural craftsmanship." },
];

export const PRODUCTS: Product[] = TYPE_CONFIG.flatMap((config) =>
  SERIES.map((series) => ({
    id: `${config.type}-${series.name.toLowerCase()}`,
    name: `${config.family} · ${series.name}`,
    family: config.family,
    type: config.type,
    kind: config.kind,
    series: series.name,
    description: series.description,
    minWidthMm: config.width[0],
    maxWidthMm: config.width[1],
    minHeightMm: config.height[0],
    maxHeightMm: config.height[1],
    baseArea: config.area,
    prices: {
      USD: { low: Math.round(config.usd[0] * series.multiplier), high: Math.round(config.usd[1] * series.multiplier) },
      CAD: { low: Math.round(config.cad[0] * series.multiplier), high: Math.round(config.cad[1] * series.multiplier) },
    },
  })),
);

export function getProduct(productId: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === productId);
}

export function eligibilityReason(opening: Opening, product: Product): string | null {
  if (opening.kind !== product.kind) return "This product is for a different opening category.";
  if (opening.type !== product.type) return `Choose a ${product.family.toLowerCase()} opening to use this product.`;
  if (opening.widthMm < product.minWidthMm || opening.widthMm > product.maxWidthMm) {
    return `Available widths are ${product.minWidthMm}–${product.maxWidthMm} mm.`;
  }
  if (opening.heightMm < product.minHeightMm || opening.heightMm > product.maxHeightMm) {
    return `Available heights are ${product.minHeightMm}–${product.maxHeightMm} mm.`;
  }
  return null;
}

export function eligibleProducts(opening: Opening): Product[] {
  return PRODUCTS.filter((product) => eligibilityReason(opening, product) === null);
}
