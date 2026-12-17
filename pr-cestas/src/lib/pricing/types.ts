/**
 * Tipos do motor de personalização. Este módulo é puro (sem acesso a banco)
 * e é usado tanto no navegador (prévia instantânea) quanto no servidor
 * (cálculo oficial). O servidor SEMPRE recalcula tudo a partir do banco.
 */

export type CustomizationMode = "EQUIVALENT_VALUE" | "REMOVAL_DISCOUNT" | "FREE_FIXED_PRICE";

export interface CatalogProduct {
  id: string;
  name: string;
  unit: string;
  priceCents: number;
  icon: string | null;
  imageUrl: string | null;
  category: string | null;
  maxQuantityPerOrder: number | null;
}

export interface SubstitutionOption {
  toProductId: string;
  /** Equivalência: fromQuantity do original = toQuantity do substituto. */
  fromQuantity: number;
  toQuantity: number;
  /** Valor adicional por unidade do substituto. */
  extraChargeCents: number;
}

export interface BasketLineConfig {
  basketItemId: string;
  productId: string;
  quantity: number;
  minQuantity: number;
  maxQuantity: number | null;
  substitutable: boolean;
  substitutions: SubstitutionOption[];
}

export interface BasketRules {
  mode: CustomizationMode;
  allowRemovals: boolean;
  allowIncreases: boolean;
  allowSubstitutions: boolean;
  allowExtraProducts: boolean;
  minTotalUnits: number | null;
  maxTotalUnits: number | null;
  valueToleranceCents: number | null;
  removalDiscountPercent: number;
  maxDiscountCents: number | null;
  minFinalPriceCents: number | null;
}

export interface PricingContext {
  basketName: string;
  originalPriceCents: number;
  rules: BasketRules;
  lines: BasketLineConfig[];
  /** Todos os produtos referenciados (originais, substitutos e extras). */
  products: Record<string, CatalogProduct>;
  /** Produtos que podem ser adicionados como extra. */
  extraProductIds: string[];
}

export interface LineSelection {
  basketItemId: string;
  quantity: number;
  replacementProductId?: string | null;
}

export interface ExtraSelection {
  productId: string;
  quantity: number;
}

export interface CustomerSelection {
  lines: LineSelection[];
  extras: ExtraSelection[];
}

export type ItemChangeType =
  | "UNCHANGED"
  | "INCREASED"
  | "DECREASED"
  | "REMOVED"
  | "SUBSTITUTED"
  | "ADDED";

export interface ResultItem {
  productId: string;
  productName: string;
  unit: string;
  unitPriceCents: number;
  originalQuantity: number;
  finalQuantity: number;
  changeType: ItemChangeType;
  replacedProductId: string | null;
  replacedProductName: string | null;
  replacedQuantity: number | null;
  extraChargeCents: number;
  lineTotalCents: number;
}

export interface FinalProduct {
  productId: string;
  name: string;
  unit: string;
  quantity: number;
}

export interface Totals {
  originalPriceCents: number;
  originalItemsValueCents: number;
  finalItemsValueCents: number;
  discountCents: number;
  surchargeCents: number;
  substitutionFeesCents: number;
  finalPriceCents: number;
  differenceCents: number;
  /** Quanto o valor dos itens finais excede o permitido (0 = dentro do limite). */
  valueExcessCents: number;
  totalUnits: number;
}

export interface EvaluationResult {
  ok: boolean;
  errors: string[];
  items: ResultItem[];
  finalProducts: FinalProduct[];
  changes: string[];
  totals: Totals;
}
