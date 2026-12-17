"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { buttonClass, type ButtonVariant } from "@/components/ui/button";
import type { ActionResult } from "@/lib/validation/admin";

type Action = (state: ActionResult, formData: FormData) => Promise<ActionResult>;

interface ActionFormProps {
  action: Action;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
  resetOnSuccess?: boolean;
  /** Pede confirmação antes de enviar (ações destrutivas). */
  confirmMessage?: string;
  inline?: boolean;
}

function SubmitButton({
  label,
  pendingLabel,
  variant,
  inline,
  pending,
}: {
  label: string;
  pendingLabel?: string;
  variant: ButtonVariant;
  inline?: boolean;
  pending: boolean;
}) {
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, inline ? "sm" : "md")}>
      {pending ? (pendingLabel ?? "Salvando...") : label}
    </button>
  );
}

/** Formulário com Server Action, feedback de sucesso/erro e estado de envio. */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel,
  variant = "primary",
  className = "",
  resetOnSuccess = false,
  confirmMessage,
  inline = false,
}: ActionFormProps) {
  const [state, formAction, pending] = useActionState(action, { ok: false, message: "" });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(e) => {
        // Envio manual (em vez de <form action>) para o React não limpar os campos
        // após o envio: em caso de erro, o administrador não perde o que digitou.
        e.preventDefault();
        if (pending) return;
        if (confirmMessage && !window.confirm(confirmMessage)) return;
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
    >
      {inline ? (
        <div className="flex flex-wrap items-center gap-2">
          {children}
          <SubmitButton label={submitLabel} pendingLabel={pendingLabel} variant={variant} inline pending={pending} />
          {state.message && (
            <span role="status" className={`text-sm font-semibold ${state.ok ? "text-folha-700" : "text-tomate-600"}`}>
              {state.message}
            </span>
          )}
        </div>
      ) : (
        <>
          {children}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SubmitButton label={submitLabel} pendingLabel={pendingLabel} variant={variant} pending={pending} />
            {state.message && (
              <p
                role={state.ok ? "status" : "alert"}
                className={`rounded-xl px-3 py-2 text-sm font-semibold ${state.ok ? "bg-folha-50 text-folha-700" : "bg-tomate-50 text-tomate-600"}`}
              >
                {state.message}
              </p>
            )}
          </div>
        </>
      )}
    </form>
  );
}
