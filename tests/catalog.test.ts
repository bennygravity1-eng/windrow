import { describe, expect, it } from "vitest";
import { createDemoRevision } from "@/data/demo-project";
import { PRODUCTS, eligibleProducts, eligibilityReason } from "@/lib/catalog";

describe("product catalog", () => {
  it("provides the accepted 24–36 configurable base products", () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(24);
    expect(PRODUCTS.length).toBeLessThanOrEqual(36);
    expect(new Set(PRODUCTS.map((product) => product.id)).size).toBe(PRODUCTS.length);
  });

  it("keeps CAD and USD prices separate", () => {
    const product = PRODUCTS[0];
    expect(product.prices.USD.low).toBeGreaterThan(0);
    expect(product.prices.CAD.low).toBeGreaterThan(0);
    expect(product.prices.CAD).not.toEqual(product.prices.USD);
  });

  it("only shows products eligible for the opening", () => {
    const opening = createDemoRevision().openings.find((candidate) => candidate.shortId === "W-01")!;
    const eligible = eligibleProducts(opening);

    expect(eligible).toHaveLength(3);
    expect(eligible.every((product) => product.type === "casement")).toBe(true);
  });

  it("explains incompatibility instead of hiding it", () => {
    const opening = createDemoRevision().openings.find((candidate) => candidate.shortId === "D-01")!;
    const windowProduct = PRODUCTS.find((product) => product.type === "casement")!;
    expect(eligibilityReason(opening, windowProduct)).toBe("This product is for a different opening category.");
  });
});
