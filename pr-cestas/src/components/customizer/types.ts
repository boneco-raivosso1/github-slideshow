import type { CustomerSelection, PricingContext } from "@/lib/pricing/types";

export interface CustomizerProps {
  token: string;
  storeName: string;
  footerNote: string | null;
  basket: { name: string; description: string | null; kitLabel: string };
  context: PricingContext;
  linkCustomerName: string | null;
  /** Telefone do link já mascarado (ex.: "(41) 9****-8888"); presente = telefone opcional. */
  linkPhoneMasked: string | null;
}

export interface LineState {
  quantity: number;
  replacementProductId: string | null;
}

export interface CustomizerState {
  lines: Record<string, LineState>;
  extras: Record<string, number>;
}

export interface SubmitSuccess {
  id: string;
  code: string;
  whatsappUrl: string;
  message: string;
  finalPriceCents: number;
  originalPriceCents: number;
}

export function initialState(ctx: PricingContext): CustomizerState {
  const lines: Record<string, LineState> = {};
  for (const l of ctx.lines) lines[l.basketItemId] = { quantity: l.quantity, replacementProductId: null };
  return { lines, extras: {} };
}

export function toSelection(ctx: PricingContext, state: CustomizerState): CustomerSelection {
  return {
    lines: ctx.lines.map((l) => ({
      basketItemId: l.basketItemId,
      quantity: state.lines[l.basketItemId]?.quantity ?? l.quantity,
      replacementProductId: state.lines[l.basketItemId]?.replacementProductId ?? null,
    })),
    extras: Object.entries(state.extras)
      .filter(([, q]) => q > 0)
      .map(([productId, quantity]) => ({ productId, quantity })),
  };
}

/** Garante que um estado salvo no navegador ainda é compatível com a cesta atual. */
export function sanitizeState(ctx: PricingContext, raw: unknown): CustomizerState | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<CustomizerState>;
  const base = initialState(ctx);
  for (const line of ctx.lines) {
    const saved = candidate.lines?.[line.basketItemId];
    if (!saved || typeof saved.quantity !== "number") continue;
    const replacement =
      saved.replacementProductId && line.substitutions.some((s) => s.toProductId === saved.replacementProductId)
        ? saved.replacementProductId
        : null;
    base.lines[line.basketItemId] = { quantity: Math.max(0, Math.floor(saved.quantity)), replacementProductId: replacement };
  }
  for (const [productId, q] of Object.entries(candidate.extras ?? {})) {
    if (ctx.extraProductIds.includes(productId) && typeof q === "number" && q > 0) base.extras[productId] = Math.floor(q);
  }
  return base;
}

export const storageKeys = {
  draft: (token: string) => `prc:rascunho:${token}`,
  sent: (token: string) => `prc:enviado:${token}`,
};
