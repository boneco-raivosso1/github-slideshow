import "server-only";
import { prisma } from "@/lib/db";
import { toCents, toCentsOrNull } from "@/lib/money";
import type {
  BasketLineConfig,
  CatalogProduct,
  PricingContext,
  SubstitutionOption,
} from "@/lib/pricing/types";
import type { KitTypeValue } from "@/lib/whatsapp";

type ProductRow = {
  id: string;
  name: string;
  unit: string;
  price: { toString(): string };
  icon: string | null;
  imageUrl: string | null;
  imageId: string | null;
  category: string | null;
  maxQuantityPerOrder: number | null;
};

export function productImageSrc(p: { imageUrl: string | null; imageId: string | null }): string | null {
  if (p.imageId) return `/api/images/${p.imageId}`;
  return p.imageUrl || null;
}

function toCatalogProduct(p: ProductRow): CatalogProduct {
  return {
    id: p.id,
    name: p.name,
    unit: p.unit,
    priceCents: toCents(p.price),
    icon: p.icon,
    imageUrl: productImageSrc(p),
    category: p.category,
    maxQuantityPerOrder: p.maxQuantityPerOrder,
  };
}

const productSelect = {
  id: true,
  name: true,
  unit: true,
  price: true,
  icon: true,
  imageUrl: true,
  imageId: true,
  category: true,
  maxQuantityPerOrder: true,
} as const;

export interface BasketView {
  id: string;
  name: string;
  description: string | null;
  kitType: KitTypeValue;
  context: PricingContext;
}

/**
 * Monta o contexto de cálculo de uma cesta a partir do banco. É a ÚNICA
 * fonte de preços e regras usada pelo servidor; nada enviado pelo navegador
 * é usado como preço.
 *
 * - Produtos desativados são ignorados (não aparecem para o cliente).
 * - Trocas: nas modalidades "equivalente" e "desconto" só valem as regras
 *   cadastradas (regras específicas da cesta têm prioridade sobre as gerais).
 *   Na "troca livre", qualquer produto ativo pode substituir, e as regras
 *   cadastradas apenas ajustam equivalência e valores adicionais.
 */
export async function loadBasketView(basketId: string): Promise<BasketView | null> {
  const basket = await prisma.basket.findUnique({
    where: { id: basketId },
    include: {
      items: {
        where: { product: { active: true } },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { product: { select: productSelect } },
      },
    },
  });
  if (!basket) return null;

  const products: Record<string, CatalogProduct> = {};
  for (const item of basket.items) products[item.productId] = toCatalogProduct(item.product);

  const productIds = basket.items.map((i) => i.productId);
  const rules = await prisma.substitutionRule.findMany({
    where: {
      active: true,
      fromProductId: { in: productIds },
      toProduct: { active: true },
      OR: [{ basketId: basket.id }, { basketId: null }],
    },
    include: { toProduct: { select: productSelect } },
    orderBy: { createdAt: "asc" },
  });
  for (const r of rules) products[r.toProductId] = toCatalogProduct(r.toProduct);

  const freeMode = basket.customizationMode === "FREE_FIXED_PRICE";
  let allActive: ProductRow[] = [];
  if (freeMode || basket.allowExtraProducts) {
    allActive = await prisma.product.findMany({
      where: { active: true },
      select: { ...productSelect, allowAsAddition: true },
      orderBy: { name: "asc" },
    });
  }

  const lines: BasketLineConfig[] = basket.items.map((item) => {
    const options = new Map<string, SubstitutionOption>();
    if (freeMode && item.substitutable) {
      for (const p of allActive) {
        if (p.id === item.productId) continue;
        products[p.id] ??= toCatalogProduct(p);
        options.set(p.id, { toProductId: p.id, fromQuantity: 1, toQuantity: 1, extraChargeCents: 0 });
      }
    }
    // Regras gerais primeiro, depois as específicas (que sobrescrevem).
    const relevant = rules
      .filter((r) => r.fromProductId === item.productId && r.toProductId !== item.productId)
      .sort((a, b) => Number(a.basketId !== null) - Number(b.basketId !== null));
    for (const r of relevant) {
      options.set(r.toProductId, {
        toProductId: r.toProductId,
        fromQuantity: r.fromQuantity,
        toQuantity: r.toQuantity,
        extraChargeCents: toCents(r.extraCharge),
      });
    }
    return {
      basketItemId: item.id,
      productId: item.productId,
      quantity: item.quantity,
      minQuantity: item.minQuantity,
      maxQuantity: item.maxQuantity,
      substitutable: item.substitutable,
      substitutions: item.substitutable ? [...options.values()] : [],
    };
  });

  const basketProductIds = new Set(productIds);
  const extraProductIds: string[] = [];
  if (basket.allowExtraProducts) {
    for (const p of allActive as (ProductRow & { allowAsAddition: boolean })[]) {
      if (!p.allowAsAddition || basketProductIds.has(p.id)) continue;
      products[p.id] ??= toCatalogProduct(p);
      extraProductIds.push(p.id);
    }
  }

  return {
    id: basket.id,
    name: basket.name,
    description: basket.description,
    kitType: basket.kitType,
    context: {
      basketName: basket.name,
      originalPriceCents: toCents(basket.originalPrice),
      rules: {
        mode: basket.customizationMode,
        allowRemovals: basket.allowRemovals,
        allowIncreases: basket.allowIncreases,
        allowSubstitutions: basket.allowSubstitutions,
        allowExtraProducts: basket.allowExtraProducts,
        minTotalUnits: basket.minTotalUnits,
        maxTotalUnits: basket.maxTotalUnits,
        valueToleranceCents: toCentsOrNull(basket.valueTolerance),
        removalDiscountPercent: basket.removalDiscountPercent,
        maxDiscountCents: toCentsOrNull(basket.maxDiscount),
        minFinalPriceCents: toCentsOrNull(basket.minFinalPrice),
      },
      lines,
      products,
      extraProductIds,
    },
  };
}
