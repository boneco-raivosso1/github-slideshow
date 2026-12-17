"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ProductThumb } from "@/components/ui/product-thumb";
import { equivalentQuantity } from "@/lib/pricing/engine";
import { formatBRL, formatSignedBRL } from "@/lib/money";
import type { BasketLineConfig, EvaluationResult, PricingContext } from "@/lib/pricing/types";
import { formatQuantity } from "@/lib/units";

interface SubstituteSheetProps {
  ctx: PricingContext;
  line: BasketLineConfig;
  current: EvaluationResult;
  preview: (productId: string, quantity: number) => EvaluationResult;
  onChoose: (productId: string, quantity: number) => void;
  onClose: () => void;
}

/** Painel inferior (bottom sheet) com os produtos que podem substituir um item. */
export function SubstituteSheet({ ctx, line, current, preview, onChoose, onClose }: SubstituteSheetProps) {
  const original = ctx.products[line.productId]!;
  const [query, setQuery] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const options = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("pt-BR");
    return line.substitutions
      .map((option) => {
        const product = ctx.products[option.toProductId]!;
        const quantity = equivalentQuantity(line.quantity, option);
        const result = preview(option.toProductId, quantity);
        return { option, product, quantity, result };
      })
      .filter((o) => !q || o.product.name.toLocaleLowerCase("pt-BR").includes(q))
      .sort((a, b) => Number(b.result.ok) - Number(a.result.ok) || a.product.name.localeCompare(b.product.name, "pt-BR"));
  }, [ctx.products, line, preview, query]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <button type="button" className="absolute inset-0 bg-tinta/50" aria-label="Fechar" onClick={onClose} tabIndex={-1} />
      <div className="relative flex max-h-[88dvh] w-full max-w-lg animate-sheet flex-col rounded-t-[2rem] bg-creme shadow-2xl sm:rounded-[2rem]">
        <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-tinta/20 sm:hidden" />
        <header className="flex items-start gap-3 px-5 pb-3 pt-4">
          <div className="flex-1">
            <p className="text-sm font-bold uppercase tracking-wide text-abobora-600">Trocar produto</p>
            <h2 id="sheet-title" className="font-display text-2xl font-extrabold leading-tight">
              {original.name}
            </h2>
            <p className="text-sm text-tinta/70">Escolha o que você prefere receber no lugar.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl font-bold shadow-sm"
            aria-label="Fechar"
          >
            ✕
          </button>
        </header>

        {line.substitutions.length > 6 && (
          <div className="px-5 pb-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar produto..."
              className="h-12 w-full rounded-2xl border-2 border-creme-escuro bg-white px-4 text-base outline-none focus:border-folha-500"
            />
          </div>
        )}

        <ul className="flex-1 space-y-2 overflow-y-auto px-5 pb-6">
          {options.length === 0 && <li className="py-6 text-center text-tinta/60">Nenhum produto encontrado.</li>}
          {options.map(({ option, product, quantity, result }) => {
            const priceDelta = result.totals.finalPriceCents - current.totals.finalPriceCents;
            const exceeds = result.totals.valueExcessCents > 0;
            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onChoose(product.id, quantity)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-2 ring-transparent transition hover:ring-folha-200 active:scale-[0.98]"
                >
                  <ProductThumb name={product.name} icon={product.icon} imageUrl={product.imageUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold leading-tight">{product.name}</span>
                    <span className="block text-sm text-tinta/70">Você recebe {formatQuantity(quantity, product.unit)}</span>
                    {option.extraChargeCents > 0 && (
                      <span className="block text-xs font-semibold text-abobora-700">
                        + {formatBRL(option.extraChargeCents)} por {product.unit}
                      </span>
                    )}
                    {exceeds && (
                      <span className="block text-xs font-semibold text-tomate-600">
                        Passa {formatBRL(result.totals.valueExcessCents)} do valor — ajuste outros itens depois
                      </span>
                    )}
                  </span>
                  <span className="text-right text-sm font-extrabold">
                    {priceDelta === 0 ? (
                      <span className="text-folha-700">Mesmo preço</span>
                    ) : (
                      <span className={priceDelta > 0 ? "text-abobora-700" : "text-folha-700"}>{formatSignedBRL(priceDelta)}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
