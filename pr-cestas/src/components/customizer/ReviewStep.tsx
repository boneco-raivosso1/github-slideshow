"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { formatBRL, formatSignedBRL } from "@/lib/money";
import type { EvaluationResult, PricingContext } from "@/lib/pricing/types";
import { formatQuantity } from "@/lib/units";

export interface CustomerInfo {
  name: string;
  phone: string;
  notes: string;
  confirmed: boolean;
}

interface ReviewStepProps {
  ctx: PricingContext;
  result: EvaluationResult;
  info: CustomerInfo;
  onInfo: (info: CustomerInfo) => void;
  linkPhoneMasked: string | null;
  submitting: boolean;
  serverErrors: string[];
  onBack: () => void;
  onSubmit: () => void;
}

function Section({ title, tone, children }: { title: string; tone: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-4 shadow-sm">
      <h3 className={`mb-2 flex items-center gap-2 font-display text-lg font-extrabold ${tone}`}>{title}</h3>
      {children}
    </section>
  );
}

export function ReviewStep(props: ReviewStepProps) {
  const { ctx, result, info, onInfo, linkPhoneMasked, submitting, serverErrors } = props;
  const [touched, setTouched] = useState(false);
  const t = result.totals;

  const removed = result.items.filter((i) => i.changeType === "REMOVED");
  const decreased = result.items.filter((i) => i.changeType === "DECREASED");
  const increased = result.items.filter((i) => i.changeType === "INCREASED");
  const added = result.items.filter((i) => i.changeType === "ADDED");
  const substituted = result.items.filter((i) => i.changeType === "SUBSTITUTED");

  const nameError = info.name.trim().length < 2 ? "Informe seu nome." : null;
  const phoneDigits = info.phone.replace(/\D/g, "");
  const phoneError = !linkPhoneMasked && phoneDigits.length < 10 ? "Informe um telefone com DDD." : null;
  const confirmError = !info.confirmed ? "Marque a confirmação para continuar." : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (nameError || phoneError || confirmError) return;
    props.onSubmit();
  }

  const li = "flex justify-between gap-3 border-b border-creme-escuro py-1.5 last:border-0";

  return (
    <form onSubmit={submit} className="space-y-4 pb-8" noValidate>
      <div>
        <button type="button" onClick={props.onBack} className="mb-2 h-11 font-bold text-folha-700">
          ← Voltar e alterar
        </button>
        <h2 className="font-display text-3xl font-extrabold leading-tight">Confira sua cesta</h2>
        <p className="text-tinta/70">Veja se está tudo certo antes de enviar.</p>
      </div>

      <Section title="🧺 Produtos originais" tone="text-tinta">
        <ul className="text-sm">
          {ctx.lines.map((l) => {
            const p = ctx.products[l.productId]!;
            return (
              <li key={l.basketItemId} className={li}>
                <span>{p.name}</span>
                <span className="shrink-0 whitespace-nowrap text-right font-bold">{formatQuantity(l.quantity, p.unit)}</span>
              </li>
            );
          })}
        </ul>
      </Section>

      {result.changes.length === 0 ? (
        <Section title="✔ Nenhuma alteração" tone="text-folha-700">
          <p className="text-sm text-tinta/70">Você vai receber a cesta exatamente como ela foi montada.</p>
        </Section>
      ) : (
        <>
          {(removed.length > 0 || decreased.length > 0) && (
            <Section title="✕ Produtos retirados" tone="text-tomate-600">
              <ul className="text-sm">
                {removed.map((i) => (
                  <li key={i.productId} className={li}>
                    <span>{i.productName}</span>
                    <span className="shrink-0 whitespace-nowrap text-right font-bold">retirado ({formatQuantity(i.originalQuantity, i.unit)})</span>
                  </li>
                ))}
                {decreased.map((i) => (
                  <li key={i.productId} className={li}>
                    <span>{i.productName}</span>
                    <span className="shrink-0 whitespace-nowrap text-right font-bold">
                      {i.originalQuantity - i.finalQuantity} a menos
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {(added.length > 0 || increased.length > 0) && (
            <Section title="＋ Produtos adicionados" tone="text-folha-700">
              <ul className="text-sm">
                {increased.map((i) => (
                  <li key={i.productId} className={li}>
                    <span>{i.productName}</span>
                    <span className="shrink-0 whitespace-nowrap text-right font-bold">+{formatQuantity(i.finalQuantity - i.originalQuantity, i.unit)}</span>
                  </li>
                ))}
                {added.map((i) => (
                  <li key={i.productId} className={li}>
                    <span>{i.productName}</span>
                    <span className="shrink-0 whitespace-nowrap text-right font-bold">+{formatQuantity(i.finalQuantity, i.unit)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {substituted.length > 0 && (
            <Section title="⇄ Produtos substituídos" tone="text-abobora-700">
              <ul className="text-sm">
                {substituted.map((i) => (
                  <li key={`${i.replacedProductId}-${i.productId}`} className={li}>
                    <span>
                      {i.replacedProductName} → <strong>{i.productName}</strong>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-right font-bold">{formatQuantity(i.finalQuantity, i.unit)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}

      <Section title="📦 Quantidade final" tone="text-tinta">
        <ul className="text-sm">
          {result.finalProducts.map((p) => (
            <li key={p.productId} className={li}>
              <span>{p.name}</span>
              <span className="shrink-0 whitespace-nowrap text-right font-bold">{formatQuantity(p.quantity, p.unit)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <section className="rounded-3xl bg-folha-800 p-5 text-white shadow-md">
        <dl className="space-y-1.5 text-base">
          <div className="flex justify-between">
            <dt>Valor original</dt>
            <dd className="font-bold">{formatBRL(t.originalPriceCents)}</dd>
          </div>
          {t.discountCents > 0 && (
            <div className="flex justify-between text-folha-100">
              <dt>Desconto por retirada</dt>
              <dd className="font-bold">- {formatBRL(t.discountCents)}</dd>
            </div>
          )}
          {t.surchargeCents > 0 && (
            <div className="flex justify-between text-milho-300">
              <dt>Produtos a mais</dt>
              <dd className="font-bold">+ {formatBRL(t.surchargeCents)}</dd>
            </div>
          )}
          {t.substitutionFeesCents > 0 && (
            <div className="flex justify-between text-milho-300">
              <dt>Taxas de troca</dt>
              <dd className="font-bold">+ {formatBRL(t.substitutionFeesCents)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Diferença</dt>
            <dd className="font-bold">{formatSignedBRL(t.differenceCents)}</dd>
          </div>
          <div className="mt-2 flex items-end justify-between border-t border-white/20 pt-3">
            <dt className="text-lg font-bold">Valor final</dt>
            <dd className="font-display text-3xl font-extrabold">{formatBRL(t.finalPriceCents)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-folha-100">O valor será confirmado pela loja no WhatsApp.</p>
      </section>

      <section className="space-y-3 rounded-3xl bg-white p-4 shadow-sm">
        <h3 className="font-display text-lg font-extrabold">Seus dados</h3>
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Seu nome *</span>
          <input
            value={info.name}
            onChange={(e) => onInfo({ ...info, name: e.target.value })}
            autoComplete="name"
            maxLength={80}
            className="h-13 w-full rounded-2xl border-2 border-creme-escuro bg-creme/40 px-4 py-3 text-lg outline-none focus:border-folha-500"
            aria-invalid={touched && !!nameError}
          />
          {touched && nameError && <span className="mt-1 block text-sm font-semibold text-tomate-600">{nameError}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Telefone (WhatsApp) {linkPhoneMasked ? "— opcional" : "*"}</span>
          <input
            value={info.phone}
            onChange={(e) => onInfo({ ...info, phone: e.target.value })}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(41) 99999-9999"
            maxLength={20}
            className="h-13 w-full rounded-2xl border-2 border-creme-escuro bg-creme/40 px-4 py-3 text-lg outline-none focus:border-folha-500"
            aria-invalid={touched && !!phoneError}
          />
          {linkPhoneMasked && !info.phone && (
            <span className="mt-1 block text-sm text-tinta/60">A loja já tem seu número: {linkPhoneMasked}</span>
          )}
          {touched && phoneError && <span className="mt-1 block text-sm font-semibold text-tomate-600">{phoneError}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Observações — opcional</span>
          <textarea
            value={info.notes}
            onChange={(e) => onInfo({ ...info, notes: e.target.value })}
            maxLength={500}
            rows={2}
            placeholder="Ex.: prefiro feijão preto, entregar após as 18h..."
            className="w-full rounded-2xl border-2 border-creme-escuro bg-creme/40 px-4 py-3 text-base outline-none focus:border-folha-500"
          />
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-milho-100 p-3">
          <input
            type="checkbox"
            checked={info.confirmed}
            onChange={(e) => onInfo({ ...info, confirmed: e.target.checked })}
            className="mt-0.5 h-6 w-6 shrink-0 accent-folha-600"
          />
          <span className="font-bold">Confirmo que as alterações da minha cesta estão corretas.</span>
        </label>
        {touched && confirmError && <p className="text-sm font-semibold text-tomate-600">{confirmError}</p>}
      </section>

      {serverErrors.length > 0 && (
        <div role="alert" className="rounded-2xl border-2 border-tomate-100 bg-tomate-50 p-4 text-sm font-semibold text-tomate-600">
          {serverErrors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <Button type="submit" size="xl" className="w-full" disabled={submitting}>
        {submitting ? "Registrando..." : "Confirmar personalização"}
      </Button>
    </form>
  );
}
