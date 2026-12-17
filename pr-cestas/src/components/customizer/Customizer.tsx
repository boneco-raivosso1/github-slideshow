"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductThumb } from "@/components/ui/product-thumb";
import { Stepper } from "@/components/ui/stepper";
import { formatBRL, formatSignedBRL } from "@/lib/money";
import { evaluateCustomization, extraLimits, MODE_LABELS, modeExplanation } from "@/lib/pricing/engine";
import { pluralizeUnit } from "@/lib/units";
import { LineCard } from "./LineCard";
import { ReviewStep, type CustomerInfo } from "./ReviewStep";
import { SendStep } from "./SendStep";
import { SubstituteSheet } from "./SubstituteSheet";
import {
  initialState,
  sanitizeState,
  storageKeys,
  toSelection,
  type CustomizerProps,
  type CustomizerState,
  type SubmitSuccess,
} from "./types";

type Step = "montar" | "revisar" | "enviar";

export function Customizer(props: CustomizerProps) {
  const { context: ctx, token } = props;
  const [state, setState] = useState<CustomizerState>(() => initialState(ctx));
  const [step, setStep] = useState<Step>("montar");
  const [sheetLine, setSheetLine] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [info, setInfo] = useState<CustomerInfo>({
    name: props.linkCustomerName ?? "",
    phone: "",
    notes: "",
    confirmed: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState<SubmitSuccess | null>(null);
  const restored = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  // Recupera o rascunho salvo neste navegador (ex.: o cliente recarregou a página).
  useEffect(() => {
    try {
      const sent = sessionStorage.getItem(storageKeys.sent(token));
      if (sent) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restauração única do armazenamento do navegador
        setSuccess(JSON.parse(sent) as SubmitSuccess);
        setStep("enviar");
      } else {
        const draft = sessionStorage.getItem(storageKeys.draft(token));
        const parsed = draft ? sanitizeState(ctx, JSON.parse(draft)) : null;
        if (parsed) setState(parsed);
      }
    } catch {
      /* armazenamento indisponível: segue com a cesta original */
    }
    restored.current = true;
  }, [ctx, token]);

  useEffect(() => {
    if (!restored.current) return;
    try {
      sessionStorage.setItem(storageKeys.draft(token), JSON.stringify(state));
    } catch {
      /* ignora */
    }
  }, [state, token]);

  const result = useMemo(() => evaluateCustomization(ctx, toSelection(ctx, state)), [ctx, state]);

  const flash = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  function goTo(next: Step) {
    setStep(next);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function setLineQuantity(basketItemId: string, quantity: number) {
    const line = ctx.lines.find((l) => l.basketItemId === basketItemId)!;
    const current = state.lines[basketItemId]!;
    const product = ctx.products[current.replacementProductId ?? line.productId]!;
    setState((s) => ({ ...s, lines: { ...s.lines, [basketItemId]: { ...s.lines[basketItemId]!, quantity } } }));
    flash(quantity === 0 ? `${product.name} retirado` : `${product.name}: ${quantity} ${pluralizeUnit(product.unit, quantity)}`);
  }

  function substitute(basketItemId: string, productId: string, quantity: number) {
    setState((s) => ({ ...s, lines: { ...s.lines, [basketItemId]: { quantity, replacementProductId: productId } } }));
    setSheetLine(null);
    flash(`Trocado por ${ctx.products[productId]!.name}`);
  }

  function undoSubstitute(basketItemId: string) {
    const line = ctx.lines.find((l) => l.basketItemId === basketItemId)!;
    setState((s) => ({
      ...s,
      lines: { ...s.lines, [basketItemId]: { quantity: line.quantity, replacementProductId: null } },
    }));
    flash(`${ctx.products[line.productId]!.name} de volta à cesta`);
  }

  function setExtra(productId: string, quantity: number) {
    setState((s) => ({ ...s, extras: { ...s.extras, [productId]: quantity } }));
    const p = ctx.products[productId]!;
    flash(quantity === 0 ? `${p.name} removido` : `${p.name}: ${quantity} ${pluralizeUnit(p.unit, quantity)}`);
  }

  function resetAll() {
    setState(initialState(ctx));
    flash("Cesta original restaurada");
  }

  const preview = useCallback(
    (productId: string, quantity: number) => {
      if (!sheetLine) return result;
      return evaluateCustomization(
        ctx,
        toSelection(ctx, {
          ...state,
          lines: { ...state.lines, [sheetLine]: { quantity, replacementProductId: productId } },
        }),
      );
    },
    [ctx, result, sheetLine, state],
  );

  async function submit() {
    setSubmitting(true);
    setServerErrors([]);
    try {
      const response = await fetch("/api/customizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          customerName: info.name,
          customerPhone: info.phone || null,
          notes: info.notes || null,
          confirmed: info.confirmed,
          selection: toSelection(ctx, state),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        setServerErrors(data?.errors ?? ["Não foi possível registrar agora. Verifique sua internet e tente novamente."]);
        return;
      }
      const done: SubmitSuccess = {
        id: data.id,
        code: data.code,
        whatsappUrl: data.whatsappUrl,
        message: data.message,
        finalPriceCents: data.totals.finalPriceCents,
        originalPriceCents: data.totals.originalPriceCents,
      };
      setSuccess(done);
      try {
        sessionStorage.setItem(storageKeys.sent(token), JSON.stringify(done));
        sessionStorage.removeItem(storageKeys.draft(token));
      } catch {
        /* ignora */
      }
      goTo("enviar");
    } catch {
      setServerErrors(["Sem conexão. Verifique sua internet e tente novamente."]);
    } finally {
      setSubmitting(false);
    }
  }

  const t = result.totals;
  const rules = ctx.rules;
  const showBalance = rules.mode === "EQUIVALENT_VALUE" || (rules.mode === "FREE_FIXED_PRICE" && rules.valueToleranceCents != null);
  const balance = t.originalItemsValueCents + (rules.valueToleranceCents ?? 0) - t.finalItemsValueCents;
  const hasChanges = result.changes.length > 0;
  const activeSheet = sheetLine ? ctx.lines.find((l) => l.basketItemId === sheetLine) : undefined;
  const extras = rules.allowExtraProducts ? ctx.extraProductIds.map((id) => ctx.products[id]!).filter(Boolean) : [];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="toldo text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Logo tone="claro" storeName={props.storeName} />
          <Badge tone="amarelo" className="hidden sm:inline-flex">
            {props.basket.kitLabel}
          </Badge>
        </div>
      </header>
      <div className="toldo-borda" aria-hidden="true" />

      <main ref={topRef} className="mx-auto w-full max-w-2xl flex-1 scroll-mt-4 px-4 pt-4">
        <Progress step={step} />

        {step === "montar" && (
          <div className="space-y-4 pb-44">
            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wide text-abobora-600">Personalize sua cesta</p>
              <h1 className="font-display text-3xl font-extrabold leading-tight text-folha-800">{props.basket.name}</h1>
              {props.basket.description && <p className="mt-1 text-tinta/75">{props.basket.description}</p>}
              <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase text-tinta/60">Valor da cesta</p>
                  <p className="font-display text-3xl font-extrabold">{formatBRL(ctx.originalPriceCents)}</p>
                </div>
                <Badge tone="verde">{MODE_LABELS[rules.mode]}</Badge>
              </div>
              <p className="mt-3 rounded-2xl bg-folha-50 p-3 text-sm text-folha-900">{modeExplanation(rules)}</p>
              {(rules.minTotalUnits != null || rules.maxTotalUnits != null) && (
                <p className="mt-2 text-sm text-tinta/70">
                  {rules.minTotalUnits != null && `Mínimo de ${rules.minTotalUnits} itens. `}
                  {rules.maxTotalUnits != null && `Máximo de ${rules.maxTotalUnits} itens.`}
                </p>
              )}
            </section>

            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-xl font-extrabold">Produtos da cesta</h2>
              {hasChanges && (
                <button type="button" onClick={resetAll} className="h-10 text-sm font-bold text-folha-700">
                  ↺ Desfazer tudo
                </button>
              )}
            </div>

            <div className="space-y-3">
              {ctx.lines.map((line) => (
                <LineCard
                  key={line.basketItemId}
                  ctx={ctx}
                  line={line}
                  state={state.lines[line.basketItemId]!}
                  onQuantity={(q) => setLineQuantity(line.basketItemId, q)}
                  onOpenSubstitute={() => setSheetLine(line.basketItemId)}
                  onUndoSubstitute={() => undoSubstitute(line.basketItemId)}
                />
              ))}
            </div>

            {extras.length > 0 && (
              <section className="space-y-3 pt-2">
                <div className="px-1">
                  <h2 className="font-display text-xl font-extrabold">Quer acrescentar algo?</h2>
                  <p className="text-sm text-tinta/70">Outros produtos que podem entrar na sua cesta.</p>
                </div>
                {extras.map((p) => {
                  const qty = state.extras[p.id] ?? 0;
                  const limits = extraLimits(p);
                  return (
                    <article key={p.id} className="flex items-center gap-3 rounded-3xl bg-white p-3 shadow-sm">
                      <ProductThumb name={p.name} icon={p.icon} imageUrl={p.imageUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-extrabold leading-tight">{p.name}</h3>
                        <p className="text-xs text-tinta/60">
                          {formatBRL(p.priceCents)} / {p.unit}
                        </p>
                      </div>
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => setExtra(p.id, 1)}
                          className="h-12 rounded-xl bg-folha-600 px-4 font-bold text-white shadow-sm active:scale-95"
                          aria-label={`Adicionar ${p.name}`}
                        >
                          + Adicionar
                        </button>
                      ) : (
                        <Stepper
                          value={qty}
                          min={0}
                          max={limits.max}
                          onChange={(q) => setExtra(p.id, q)}
                          label={p.name}
                          unitLabel={pluralizeUnit(p.unit, qty)}
                        />
                      )}
                    </article>
                  );
                })}
              </section>
            )}
          </div>
        )}

        {step === "revisar" && (
          <ReviewStep
            ctx={ctx}
            result={result}
            info={info}
            onInfo={setInfo}
            linkPhoneMasked={props.linkPhoneMasked}
            submitting={submitting}
            serverErrors={serverErrors}
            onBack={() => goTo("montar")}
            onSubmit={submit}
          />
        )}

        {step === "enviar" && success && <SendStep token={token} success={success} />}
      </main>

      {step === "montar" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-creme-escuro bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(31,42,31,0.08)] backdrop-blur">
          <div className="mx-auto max-w-2xl px-4 py-3">
            {toast && (
              <p key={toast.id} className="mb-2 animate-fade-up text-center text-sm font-bold text-folha-700" role="status">
                ✔ {toast.text}
              </p>
            )}
            {!result.ok && (
              <p className="mb-2 rounded-xl bg-tomate-50 px-3 py-2 text-sm font-semibold text-tomate-600" role="alert">
                {result.errors[0]}
              </p>
            )}
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase text-tinta/60">{rules.mode === "REMOVAL_DISCOUNT" ? "Valor final" : "Valor da cesta"}</p>
                <p className="font-display text-2xl font-extrabold leading-none">
                  {formatBRL(t.finalPriceCents)}
                  {t.differenceCents !== 0 && (
                    <span className={`ml-2 align-middle text-sm ${t.differenceCents > 0 ? "text-abobora-700" : "text-folha-700"}`}>
                      {formatSignedBRL(t.differenceCents)}
                    </span>
                  )}
                </p>
                {showBalance && (
                  <p className={`text-xs font-bold ${balance < 0 ? "text-tomate-600" : "text-folha-700"}`}>
                    {balance < 0 ? `Passou ${formatBRL(-balance)} do valor` : `Saldo para trocas: ${formatBRL(balance)}`}
                  </p>
                )}
              </div>
              <Button size="lg" onClick={() => goTo("revisar")} disabled={!result.ok}>
                Revisar →
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeSheet && (
        <SubstituteSheet
          ctx={ctx}
          line={activeSheet}
          current={result}
          preview={preview}
          onChoose={(productId, quantity) => substitute(activeSheet.basketItemId, productId, quantity)}
          onClose={() => setSheetLine(null)}
        />
      )}

      <footer className="mx-auto w-full max-w-2xl px-4 pb-6 pt-2 text-center text-xs text-tinta/60">
        {props.footerNote && <p className="mb-1">{props.footerNote}</p>}
        <p>{props.storeName} · Monte sua cesta do seu jeito</p>
      </footer>
    </div>
  );
}

function Progress({ step }: { step: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "montar", label: "Montar" },
    { key: "revisar", label: "Revisar" },
    { key: "enviar", label: "Enviar" },
  ];
  const index = steps.findIndex((s) => s.key === step);
  return (
    <ol className="mb-4 flex items-center gap-2" aria-label="Etapas">
      {steps.map((s, i) => (
        <li key={s.key} className="flex flex-1 items-center gap-2" aria-current={i === index ? "step" : undefined}>
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
              i < index ? "bg-folha-600 text-white" : i === index ? "bg-abobora-500 text-white" : "bg-creme-escuro text-tinta/50"
            }`}
          >
            {i < index ? "✔" : i + 1}
          </span>
          <span className={`text-sm font-bold ${i === index ? "text-tinta" : "text-tinta/50"}`}>{s.label}</span>
          {i < steps.length - 1 && <span className="h-0.5 flex-1 rounded bg-creme-escuro" />}
        </li>
      ))}
    </ol>
  );
}
