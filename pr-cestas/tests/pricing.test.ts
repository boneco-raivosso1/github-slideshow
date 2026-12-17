import { describe, expect, it } from "vitest";
import { defaultSelection, evaluateCustomization, lineLimits } from "@/lib/pricing/engine";
import type { CustomerSelection } from "@/lib/pricing/types";
import { makeContext } from "./fixtures";

function withChanges(ctx: ReturnType<typeof makeContext>, changes: Record<string, { quantity: number; replacementProductId?: string }>, extras: CustomerSelection["extras"] = []): CustomerSelection {
  const sel = defaultSelection(ctx);
  sel.lines = sel.lines.map((l) => (changes[l.basketItemId] ? { ...l, ...changes[l.basketItemId] } : l));
  sel.extras = extras;
  return sel;
}

describe("seleção original", () => {
  it("não gera alterações e mantém o preço", () => {
    const ctx = makeContext();
    const r = evaluateCustomization(ctx, defaultSelection(ctx));
    expect(r.ok).toBe(true);
    expect(r.changes).toEqual([]);
    expect(r.totals.originalItemsValueCents).toBe(11650);
    expect(r.totals.finalPriceCents).toBe(15000);
    expect(r.totals.differenceCents).toBe(0);
    expect(r.totals.totalUnits).toBe(11);
  });
});

describe("troca por valor equivalente", () => {
  it("permite retirar e trocar dentro do valor, sem desconto", () => {
    const ctx = makeContext();
    const r = evaluateCustomization(ctx, withChanges(ctx, { i3: { quantity: 0 }, i6: { quantity: 2, replacementProductId: "achocolatado" } }));
    expect(r.ok).toBe(true);
    expect(r.totals.finalPriceCents).toBe(15000);
    expect(r.changes).toContain("Açúcar retirado.");
    expect(r.changes).toContain("Café substituído por Achocolatado (2 unidades).");
    expect(r.finalProducts.find((p) => p.productId === "cafe")).toBeUndefined();
  });

  it("bloqueia quando o valor final ultrapassa o original", () => {
    const ctx = makeContext();
    const r = evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 3 } }));
    expect(r.ok).toBe(false);
    expect(r.totals.valueExcessCents).toBe(2500);
  });

  it("aceita aumento compensado por retirada", () => {
    const ctx = makeContext();
    // +1 arroz (2500) compensado retirando café (1800) e açúcar (500) e 1 macarrão (450) = 2750
    const r = evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 3 }, i6: { quantity: 0 }, i3: { quantity: 0 }, i5: { quantity: 2 } }));
    expect(r.ok).toBe(true);
    expect(r.totals.finalPriceCents).toBe(15000);
  });

  it("respeita a tolerância configurada", () => {
    const ctx = makeContext({ valueToleranceCents: 2500 });
    expect(evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 3 } })).ok).toBe(true);
  });
});

describe("retirada com desconto", () => {
  it("desconta o valor retirado e cobra acréscimos", () => {
    const ctx = makeContext({ mode: "REMOVAL_DISCOUNT" });
    const removed = evaluateCustomization(ctx, withChanges(ctx, { i6: { quantity: 0 } }));
    expect(removed.ok).toBe(true);
    expect(removed.totals.discountCents).toBe(1800);
    expect(removed.totals.finalPriceCents).toBe(13200);
    expect(removed.totals.differenceCents).toBe(-1800);

    const added = evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 3 } }));
    expect(added.totals.surchargeCents).toBe(2500);
    expect(added.totals.finalPriceCents).toBe(17500);
  });

  it("aplica percentual, teto de desconto e preço mínimo", () => {
    const ctx = makeContext({ mode: "REMOVAL_DISCOUNT", removalDiscountPercent: 50, maxDiscountCents: 1000 });
    const r = evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 0 }, i6: { quantity: 0 } }));
    // retirado 6800 -> 50% = 3400 -> teto 1000
    expect(r.totals.discountCents).toBe(1000);
    expect(r.totals.finalPriceCents).toBe(14000);

    const floor = makeContext({ mode: "REMOVAL_DISCOUNT", minFinalPriceCents: 14500 });
    const f = evaluateCustomization(floor, withChanges(floor, { i6: { quantity: 0 } }));
    expect(f.totals.finalPriceCents).toBe(14500);
    expect(f.totals.discountCents).toBe(500);
  });
});

describe("troca livre com preço fixo", () => {
  it("mantém o preço e só limita valor quando configurado", () => {
    const ctx = makeContext({ mode: "FREE_FIXED_PRICE" });
    const r = evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 4 } }));
    expect(r.ok).toBe(true);
    expect(r.totals.finalPriceCents).toBe(15000);

    const limited = makeContext({ mode: "FREE_FIXED_PRICE", valueToleranceCents: 1000 });
    expect(evaluateCustomization(limited, withChanges(limited, { i1: { quantity: 4 } })).ok).toBe(false);
  });
});

describe("regras de proteção", () => {
  it("respeita mínimo e máximo por item", () => {
    const ctx = makeContext();
    expect(evaluateCustomization(ctx, withChanges(ctx, { i4: { quantity: 0 } })).errors[0]).toMatch(/não pode ser retirado/);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 5 } })).ok).toBe(false);
    expect(lineLimits(ctx.rules, ctx.lines[0]!, ctx.products.arroz)).toEqual({ min: 0, max: 4 });
  });

  it("bloqueia aumento e retirada quando desabilitados", () => {
    const ctx = makeContext({ allowIncreases: false, allowRemovals: false, valueToleranceCents: 99999 });
    expect(evaluateCustomization(ctx, withChanges(ctx, { i2: { quantity: 3 } })).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i2: { quantity: 1 } })).ok).toBe(false);
  });

  it("bloqueia trocas não cadastradas ou em item não substituível", () => {
    const ctx = makeContext();
    expect(evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 1, replacementProductId: "achocolatado" } })).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i4: { quantity: 1, replacementProductId: "achocolatado" } })).ok).toBe(false);
    const noSubs = makeContext({ allowSubstitutions: false });
    expect(evaluateCustomization(noSubs, withChanges(noSubs, { i6: { quantity: 2, replacementProductId: "achocolatado" } })).ok).toBe(false);
  });

  it("limita a quantidade do substituto pela equivalência", () => {
    const ctx = makeContext({ allowIncreases: false });
    expect(evaluateCustomization(ctx, withChanges(ctx, { i6: { quantity: 3, replacementProductId: "achocolatado" } })).ok).toBe(false);
  });

  it("cobra taxa de troca configurada", () => {
    const ctx = makeContext();
    ctx.lines[5]!.substitutions[0]!.extraChargeCents = 100;
    const r = evaluateCustomization(ctx, withChanges(ctx, { i6: { quantity: 2, replacementProductId: "achocolatado" } }));
    expect(r.totals.substitutionFeesCents).toBe(200);
    expect(r.totals.finalPriceCents).toBe(15200);
  });

  it("valida produtos extras", () => {
    const ctx = makeContext({ mode: "REMOVAL_DISCOUNT" });
    const ok = evaluateCustomization(ctx, withChanges(ctx, {}, [{ productId: "leite", quantity: 2 }]));
    expect(ok.ok).toBe(true);
    expect(ok.totals.surchargeCents).toBe(1100);
    expect(evaluateCustomization(ctx, withChanges(ctx, {}, [{ productId: "leite", quantity: 7 }])).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, {}, [{ productId: "cafe", quantity: 1 }])).ok).toBe(false);
    const closed = makeContext({ allowExtraProducts: false });
    expect(evaluateCustomization(closed, withChanges(closed, {}, [{ productId: "leite", quantity: 1 }])).ok).toBe(false);
  });

  it("rejeita itens desconhecidos, repetidos, quantidades inválidas e cesta vazia", () => {
    const ctx = makeContext();
    const sel = defaultSelection(ctx);
    expect(evaluateCustomization(ctx, { ...sel, lines: [...sel.lines, { basketItemId: "x", quantity: 1 }] }).ok).toBe(false);
    expect(evaluateCustomization(ctx, { ...sel, lines: [...sel.lines, sel.lines[0]!] }).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: 1.5 } })).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i1: { quantity: -1 } })).ok).toBe(false);
    const empty = withChanges(ctx, { i1: { quantity: 0 }, i2: { quantity: 0 }, i3: { quantity: 0 }, i4: { quantity: 1 }, i5: { quantity: 0 }, i6: { quantity: 0 } });
    empty.lines = empty.lines.filter((l) => l.basketItemId !== "i4");
    const noOil = makeContext();
    noOil.lines[3]!.minQuantity = 0;
    expect(evaluateCustomization(noOil, { ...empty, lines: [...empty.lines, { basketItemId: "i4", quantity: 0 }] }).errors).toContain("A cesta não pode ficar vazia.");
  });

  it("respeita limites de total de itens", () => {
    const ctx = makeContext({ maxTotalUnits: 11, minTotalUnits: 10, mode: "FREE_FIXED_PRICE" });
    expect(evaluateCustomization(ctx, withChanges(ctx, { i2: { quantity: 3 } })).ok).toBe(false);
    expect(evaluateCustomization(ctx, withChanges(ctx, { i5: { quantity: 1 } })).ok).toBe(false);
  });
});
