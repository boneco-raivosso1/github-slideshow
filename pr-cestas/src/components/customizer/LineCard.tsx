"use client";

import { Badge } from "@/components/ui/badge";
import { ProductThumb } from "@/components/ui/product-thumb";
import { Stepper } from "@/components/ui/stepper";
import { formatBRL } from "@/lib/money";
import { lineLimits, replacementLimits } from "@/lib/pricing/engine";
import type { BasketLineConfig, PricingContext } from "@/lib/pricing/types";
import { formatQuantity, pluralizeUnit } from "@/lib/units";
import type { LineState } from "./types";

interface LineCardProps {
  ctx: PricingContext;
  line: BasketLineConfig;
  state: LineState;
  onQuantity: (quantity: number) => void;
  onOpenSubstitute: () => void;
  onUndoSubstitute: () => void;
}

export function LineCard({ ctx, line, state, onQuantity, onOpenSubstitute, onUndoSubstitute }: LineCardProps) {
  const original = ctx.products[line.productId]!;
  const replacement = state.replacementProductId ? ctx.products[state.replacementProductId] : undefined;
  const option = replacement ? line.substitutions.find((s) => s.toProductId === replacement.id) : undefined;

  const canSubstitute = ctx.rules.allowSubstitutions && line.substitutable && line.substitutions.length > 0;

  if (replacement && option) {
    const limits = replacementLimits(ctx.rules, line, option, original, replacement);
    return (
      <article className="animate-fade-up rounded-3xl border-2 border-abobora-400 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <ProductThumb name={replacement.name} icon={replacement.icon} imageUrl={replacement.imageUrl} />
          <div className="min-w-0 flex-1">
            <Badge tone="laranja">⇄ Trocado</Badge>
            <h3 className="mt-1 text-lg font-extrabold leading-tight">{replacement.name}</h3>
            <p className="text-sm text-tinta/70">
              no lugar de <span className="font-bold line-through decoration-tomate-500/60">{original.name}</span> (
              {formatQuantity(line.quantity, original.unit)})
            </p>
            {option.extraChargeCents > 0 && (
              <p className="mt-1 text-xs font-semibold text-abobora-700">
                Taxa de troca: {formatBRL(option.extraChargeCents)} por{" "}
                {replacement.unit}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Stepper
            value={state.quantity}
            min={limits.min}
            max={limits.max}
            onChange={onQuantity}
            label={replacement.name}
            unitLabel={pluralizeUnit(replacement.unit, state.quantity)}
          />
          <button
            type="button"
            onClick={onUndoSubstitute}
            className="h-12 rounded-xl px-3 text-sm font-bold text-folha-700 underline-offset-4 hover:underline"
          >
            ↺ Desfazer troca
          </button>
        </div>
      </article>
    );
  }

  const limits = lineLimits(ctx.rules, line, original);
  const removed = state.quantity === 0;
  const diff = state.quantity - line.quantity;

  if (removed) {
    return (
      <article className="animate-fade-up rounded-3xl border-2 border-dashed border-tomate-100 bg-tomate-50/50 p-4">
        <div className="flex items-center gap-3">
          <ProductThumb name={original.name} icon={original.icon} imageUrl={original.imageUrl} muted />
          <div className="min-w-0 flex-1">
            <Badge tone="vermelho">✕ Retirado</Badge>
            <h3 className="mt-1 text-lg font-extrabold leading-tight text-tinta/60 line-through">{original.name}</h3>
            <p className="text-sm text-tinta/60">Na cesta original: {formatQuantity(line.quantity, original.unit)}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onQuantity(line.quantity)}
            className="h-12 flex-1 rounded-xl bg-white px-4 font-bold text-folha-700 shadow-sm ring-2 ring-folha-200 active:scale-[0.98]"
          >
            ↺ Devolver à cesta
          </button>
          {canSubstitute && (
            <button
              type="button"
              onClick={onOpenSubstitute}
              className="h-12 flex-1 rounded-xl bg-abobora-500 px-4 font-bold text-white shadow-sm active:scale-[0.98]"
            >
              ⇄ Trocar por outro
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      className={`rounded-3xl border-2 bg-white p-4 shadow-sm transition-colors ${diff !== 0 ? "border-folha-200" : "border-transparent"}`}
    >
      <div className="flex items-start gap-3">
        <ProductThumb name={original.name} icon={original.icon} imageUrl={original.imageUrl} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-extrabold leading-tight">{original.name}</h3>
          <p className="text-sm text-tinta/70">Na cesta original: {formatQuantity(line.quantity, original.unit)}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {diff > 0 && <Badge tone="verde">+{diff} a mais</Badge>}
            {diff < 0 && <Badge tone="amarelo">{diff} a menos</Badge>}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Stepper
          value={state.quantity}
          min={limits.min}
          max={limits.max}
          onChange={onQuantity}
          label={original.name}
          unitLabel={pluralizeUnit(original.unit, state.quantity)}
        />
        <div className="flex gap-2">
          {canSubstitute && (
            <button
              type="button"
              onClick={onOpenSubstitute}
              className="h-12 rounded-xl bg-abobora-50 px-3 text-sm font-bold text-abobora-700 ring-1 ring-abobora-100 active:scale-95"
            >
              ⇄ Trocar
            </button>
          )}
          {limits.min === 0 && (
            <button
              type="button"
              onClick={() => onQuantity(0)}
              className="h-12 rounded-xl px-3 text-sm font-bold text-tomate-600 ring-1 ring-tomate-100 active:scale-95"
              aria-label={`Retirar ${original.name}`}
            >
              ✕ Retirar
            </button>
          )}
        </div>
      </div>
      {limits.max === state.quantity && ctx.rules.allowIncreases && (
        <p className="mt-2 text-xs font-semibold text-tinta/60">Quantidade máxima para este item.</p>
      )}
    </article>
  );
}
