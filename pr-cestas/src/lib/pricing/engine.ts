import { formatBRL } from "../money";
import { formatQuantity } from "../units";
import type {
  BasketLineConfig,
  BasketRules,
  CatalogProduct,
  CustomerSelection,
  EvaluationResult,
  FinalProduct,
  ResultItem,
  SubstitutionOption,
  Totals,
} from "./types";
import type { PricingContext } from "./types";

/** Limite máximo padrão por item quando o administrador não define um. */
export const DEFAULT_MAX_QUANTITY = 99;

export interface Limits {
  min: number;
  max: number;
}

function capByProduct(max: number, product: CatalogProduct | undefined, floor: number) {
  if (product?.maxQuantityPerOrder != null) {
    return Math.max(floor, Math.min(max, product.maxQuantityPerOrder));
  }
  return max;
}

/** Quantidades mínima e máxima permitidas para um item original da cesta. */
export function lineLimits(
  rules: BasketRules,
  line: BasketLineConfig,
  product: CatalogProduct | undefined,
): Limits {
  const min = rules.allowRemovals ? Math.min(line.minQuantity, line.quantity) : line.quantity;
  let max = rules.allowIncreases
    ? (line.maxQuantity ?? Math.max(line.quantity, DEFAULT_MAX_QUANTITY))
    : line.quantity;
  max = capByProduct(max, product, line.quantity);
  return { min, max: Math.max(min, max) };
}

/** Quantidade do substituto equivalente à quantidade original do item. */
export function equivalentQuantity(originalQuantity: number, option: SubstitutionOption): number {
  const from = Math.max(1, option.fromQuantity);
  return Math.max(1, Math.floor((originalQuantity * option.toQuantity) / from));
}

/** Limites para o produto substituto de um item. */
export function replacementLimits(
  rules: BasketRules,
  line: BasketLineConfig,
  option: SubstitutionOption,
  originalProduct: CatalogProduct | undefined,
  replacementProduct: CatalogProduct | undefined,
): Limits {
  const equivalent = equivalentQuantity(line.quantity, option);
  const min = rules.allowRemovals ? 1 : equivalent;
  let max = equivalent;
  if (rules.allowIncreases) {
    const lineMax = lineLimits(rules, line, originalProduct).max;
    max = Math.max(equivalent, equivalentQuantity(lineMax, option));
  }
  max = capByProduct(max, replacementProduct, min);
  return { min, max: Math.max(min, max) };
}

export function extraLimits(product: CatalogProduct | undefined): Limits {
  return { min: 1, max: product?.maxQuantityPerOrder ?? DEFAULT_MAX_QUANTITY };
}

/** Seleção inicial: a cesta exatamente como foi montada pela loja. */
export function defaultSelection(ctx: PricingContext): CustomerSelection {
  return {
    lines: ctx.lines.map((l) => ({
      basketItemId: l.basketItemId,
      quantity: l.quantity,
      replacementProductId: null,
    })),
    extras: [],
  };
}

const isPositiveInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

/**
 * Avalia a seleção do cliente: valida todas as regras comerciais e calcula
 * os valores. Função pura e determinística.
 */
export function evaluateCustomization(
  ctx: PricingContext,
  selection: CustomerSelection,
): EvaluationResult {
  const { rules, products } = ctx;
  const errors: string[] = [];
  const items: ResultItem[] = [];
  const changes: string[] = [];

  const selectionByLine = new Map<string, CustomerSelection["lines"][number]>();
  for (const sel of selection.lines) {
    if (selectionByLine.has(sel.basketItemId)) {
      errors.push("Item repetido na personalização.");
      continue;
    }
    if (!ctx.lines.some((l) => l.basketItemId === sel.basketItemId)) {
      errors.push("A personalização contém um item que não pertence a esta cesta.");
      continue;
    }
    selectionByLine.set(sel.basketItemId, sel);
  }

  let originalItemsValue = 0;
  let substitutionFees = 0;

  for (const line of ctx.lines) {
    const product = products[line.productId];
    if (!product) {
      errors.push("Produto da cesta indisponível.");
      continue;
    }
    originalItemsValue += line.quantity * product.priceCents;
    const sel = selectionByLine.get(line.basketItemId) ?? {
      basketItemId: line.basketItemId,
      quantity: line.quantity,
      replacementProductId: null,
    };

    if (!isPositiveInt(sel.quantity)) {
      errors.push(`Quantidade inválida para ${product.name}.`);
      continue;
    }

    if (sel.replacementProductId) {
      const option = line.substitutions.find((o) => o.toProductId === sel.replacementProductId);
      const replacement = option ? products[option.toProductId] : undefined;
      if (!rules.allowSubstitutions || !line.substitutable || !option || !replacement) {
        errors.push(`A troca de ${product.name} pelo produto escolhido não é permitida.`);
        continue;
      }
      const limits = replacementLimits(rules, line, option, product, replacement);
      if (sel.quantity < limits.min || sel.quantity > limits.max) {
        errors.push(
          `${replacement.name}: escolha entre ${limits.min} e ${limits.max} (troca de ${product.name}).`,
        );
        continue;
      }
      const fee = sel.quantity * option.extraChargeCents;
      substitutionFees += fee;
      items.push({
        productId: replacement.id,
        productName: replacement.name,
        unit: replacement.unit,
        unitPriceCents: replacement.priceCents,
        originalQuantity: 0,
        finalQuantity: sel.quantity,
        changeType: "SUBSTITUTED",
        replacedProductId: product.id,
        replacedProductName: product.name,
        replacedQuantity: line.quantity,
        extraChargeCents: option.extraChargeCents,
        lineTotalCents: sel.quantity * replacement.priceCents,
      });
      changes.push(
        `${product.name} substituído por ${replacement.name} (${formatQuantity(sel.quantity, replacement.unit)}).`,
      );
      continue;
    }

    const limits = lineLimits(rules, line, product);
    if (sel.quantity < limits.min || sel.quantity > limits.max) {
      if (sel.quantity === 0 && limits.min > 0) {
        errors.push(`${product.name} não pode ser retirado desta cesta.`);
      } else {
        errors.push(`${product.name}: a quantidade deve ficar entre ${limits.min} e ${limits.max}.`);
      }
      continue;
    }

    let changeType: ResultItem["changeType"] = "UNCHANGED";
    if (sel.quantity === 0) {
      changeType = "REMOVED";
      changes.push(`${product.name} retirado.`);
    } else if (sel.quantity > line.quantity) {
      changeType = "INCREASED";
      changes.push(
        `${product.name} aumentado de ${line.quantity} para ${formatQuantity(sel.quantity, product.unit)}.`,
      );
    } else if (sel.quantity < line.quantity) {
      changeType = "DECREASED";
      changes.push(
        `${product.name} reduzido de ${line.quantity} para ${formatQuantity(sel.quantity, product.unit)}.`,
      );
    }
    items.push({
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      unitPriceCents: product.priceCents,
      originalQuantity: line.quantity,
      finalQuantity: sel.quantity,
      changeType,
      replacedProductId: null,
      replacedProductName: null,
      replacedQuantity: null,
      extraChargeCents: 0,
      lineTotalCents: sel.quantity * product.priceCents,
    });
  }

  // ---- Produtos extras ----
  const basketProductIds = new Set(ctx.lines.map((l) => l.productId));
  const seenExtras = new Set<string>();
  for (const extra of selection.extras) {
    if (extra.quantity === 0) continue;
    const product = products[extra.productId];
    if (!rules.allowExtraProducts) {
      errors.push("Esta cesta não permite adicionar outros produtos.");
      break;
    }
    if (
      !product ||
      !ctx.extraProductIds.includes(extra.productId) ||
      basketProductIds.has(extra.productId) ||
      seenExtras.has(extra.productId)
    ) {
      errors.push("Um dos produtos adicionados não está disponível para esta cesta.");
      continue;
    }
    seenExtras.add(extra.productId);
    const limits = extraLimits(product);
    if (!isPositiveInt(extra.quantity) || extra.quantity < limits.min || extra.quantity > limits.max) {
      errors.push(`${product.name}: a quantidade deve ficar entre ${limits.min} e ${limits.max}.`);
      continue;
    }
    items.push({
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      unitPriceCents: product.priceCents,
      originalQuantity: 0,
      finalQuantity: extra.quantity,
      changeType: "ADDED",
      replacedProductId: null,
      replacedProductName: null,
      replacedQuantity: null,
      extraChargeCents: 0,
      lineTotalCents: extra.quantity * product.priceCents,
    });
    changes.push(`${product.name} adicionado (${formatQuantity(extra.quantity, product.unit)}).`);
  }

  // ---- Produtos finais (agrupados por produto) ----
  const finalMap = new Map<string, FinalProduct>();
  for (const item of items) {
    if (item.finalQuantity <= 0) continue;
    const existing = finalMap.get(item.productId);
    if (existing) existing.quantity += item.finalQuantity;
    else
      finalMap.set(item.productId, {
        productId: item.productId,
        name: item.productName,
        unit: item.unit,
        quantity: item.finalQuantity,
      });
  }
  const finalProducts = [...finalMap.values()];
  for (const fp of finalProducts) {
    const max = products[fp.productId]?.maxQuantityPerOrder;
    if (max != null && fp.quantity > max) {
      errors.push(`${fp.name}: o máximo permitido é ${formatQuantity(max, fp.unit)}.`);
    }
  }

  const totalUnits = finalProducts.reduce((s, p) => s + p.quantity, 0);
  if (totalUnits === 0) errors.push("A cesta não pode ficar vazia.");
  if (rules.minTotalUnits != null && totalUnits < rules.minTotalUnits) {
    errors.push(`A cesta precisa ter pelo menos ${rules.minTotalUnits} itens no total.`);
  }
  if (rules.maxTotalUnits != null && totalUnits > rules.maxTotalUnits) {
    errors.push(`A cesta pode ter no máximo ${rules.maxTotalUnits} itens no total.`);
  }

  // ---- Valores ----
  const finalItemsValue = items.reduce((s, i) => s + i.lineTotalCents, 0);
  const totals = computeTotals(ctx, originalItemsValue, finalItemsValue, substitutionFees, totalUnits);
  if (totals.valueExcessCents > 0) {
    errors.push(
      `Os itens escolhidos ultrapassam o valor permitido em ${formatBRL(totals.valueExcessCents)}. ` +
        "Diminua ou retire algum item para equilibrar.",
    );
  }

  return { ok: errors.length === 0, errors, items, finalProducts, changes, totals };
}

function computeTotals(
  ctx: PricingContext,
  originalItemsValue: number,
  finalItemsValue: number,
  substitutionFees: number,
  totalUnits: number,
): Totals {
  const { rules, originalPriceCents } = ctx;
  let discount = 0;
  let surcharge = 0;
  let valueExcess = 0;
  let finalPrice = originalPriceCents + substitutionFees;

  switch (rules.mode) {
    case "EQUIVALENT_VALUE": {
      const tolerance = rules.valueToleranceCents ?? 0;
      valueExcess = Math.max(0, finalItemsValue - (originalItemsValue + tolerance));
      break;
    }
    case "FREE_FIXED_PRICE": {
      if (rules.valueToleranceCents != null) {
        valueExcess = Math.max(0, finalItemsValue - (originalItemsValue + rules.valueToleranceCents));
      }
      break;
    }
    case "REMOVAL_DISCOUNT": {
      const delta = finalItemsValue - originalItemsValue;
      if (delta > 0) {
        surcharge = delta;
      } else if (delta < 0) {
        const pct = Math.min(100, Math.max(0, rules.removalDiscountPercent));
        discount = Math.floor((-delta * pct) / 100);
        if (rules.maxDiscountCents != null) discount = Math.min(discount, rules.maxDiscountCents);
      }
      const gross = originalPriceCents - discount + surcharge + substitutionFees;
      const floor = Math.max(0, rules.minFinalPriceCents ?? 0);
      finalPrice = Math.max(gross, floor);
      // Se o preço mínimo foi aplicado, o desconto efetivo é menor.
      discount = originalPriceCents + surcharge + substitutionFees - finalPrice;
      break;
    }
  }

  return {
    originalPriceCents,
    originalItemsValueCents: originalItemsValue,
    finalItemsValueCents: finalItemsValue,
    discountCents: discount,
    surchargeCents: surcharge,
    substitutionFeesCents: substitutionFees,
    finalPriceCents: finalPrice,
    differenceCents: finalPrice - originalPriceCents,
    valueExcessCents: valueExcess,
    totalUnits,
  };
}

export const MODE_LABELS: Record<PricingContext["rules"]["mode"], string> = {
  EQUIVALENT_VALUE: "Troca por valor equivalente",
  REMOVAL_DISCOUNT: "Retirada com desconto",
  FREE_FIXED_PRICE: "Troca livre com preço fixo",
};

/** Explicação curta exibida ao cliente. */
export function modeExplanation(rules: BasketRules): string {
  switch (rules.mode) {
    case "EQUIVALENT_VALUE":
      return "O valor da cesta não muda. Você pode trocar e ajustar os produtos, desde que o total fique equivalente ao da cesta original. Itens retirados não geram desconto.";
    case "REMOVAL_DISCOUNT":
      return rules.removalDiscountPercent >= 100
        ? "Retirou algum produto? O valor dele é descontado do total. Produtos a mais são somados ao valor final."
        : `Retirou algum produto? Você recebe ${rules.removalDiscountPercent}% do valor dele como desconto. Produtos a mais são somados ao valor final.`;
    case "FREE_FIXED_PRICE":
      return "Monte a cesta do seu jeito! Troque os produtos livremente, respeitando os limites indicados. O preço da cesta continua o mesmo.";
  }
}
