import type { BasketRules, CatalogProduct, PricingContext } from "@/lib/pricing/types";

const p = (id: string, name: string, priceCents: number, unit = "pacote", extra: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id, name, unit, priceCents, icon: null, imageUrl: null, category: null, maxQuantityPerOrder: null, ...extra,
});

export function makeContext(rules: Partial<BasketRules> = {}): PricingContext {
  const products = {
    arroz: p("arroz", "Arroz", 2500),
    feijao: p("feijao", "Feijão", 800),
    acucar: p("acucar", "Açúcar", 500),
    oleo: p("oleo", "Óleo", 700, "unidade"),
    macarrao: p("macarrao", "Macarrão", 450),
    cafe: p("cafe", "Café", 1800),
    achocolatado: p("achocolatado", "Achocolatado", 900, "unidade"),
    leite: p("leite", "Leite", 550, "caixa", { maxQuantityPerOrder: 6 }),
  };
  return {
    basketName: "Cesta Básica Grande",
    originalPriceCents: 15000,
    products,
    extraProductIds: ["leite"],
    rules: {
      mode: "EQUIVALENT_VALUE",
      allowRemovals: true,
      allowIncreases: true,
      allowSubstitutions: true,
      allowExtraProducts: true,
      minTotalUnits: null,
      maxTotalUnits: null,
      valueToleranceCents: null,
      removalDiscountPercent: 100,
      maxDiscountCents: null,
      minFinalPriceCents: null,
      ...rules,
    },
    lines: [
      { basketItemId: "i1", productId: "arroz", quantity: 2, minQuantity: 0, maxQuantity: 4, substitutable: true, substitutions: [] },
      { basketItemId: "i2", productId: "feijao", quantity: 2, minQuantity: 0, maxQuantity: null, substitutable: true, substitutions: [] },
      { basketItemId: "i3", productId: "acucar", quantity: 1, minQuantity: 0, maxQuantity: null, substitutable: true, substitutions: [] },
      { basketItemId: "i4", productId: "oleo", quantity: 2, minQuantity: 1, maxQuantity: null, substitutable: false, substitutions: [] },
      { basketItemId: "i5", productId: "macarrao", quantity: 3, minQuantity: 0, maxQuantity: null, substitutable: true, substitutions: [] },
      {
        basketItemId: "i6", productId: "cafe", quantity: 1, minQuantity: 0, maxQuantity: null, substitutable: true,
        substitutions: [{ toProductId: "achocolatado", fromQuantity: 1, toQuantity: 2, extraChargeCents: 0 }],
      },
    ],
  };
}
// Valor original dos itens: 5000 + 1600 + 500 + 1400 + 1350 + 1800 = 11650
