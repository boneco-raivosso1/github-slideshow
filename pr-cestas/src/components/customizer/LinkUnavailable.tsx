"use client";

import { useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/Logo";
import { SendStep } from "./SendStep";
import { storageKeys, type SubmitSuccess } from "./types";

const noop = () => () => {};

/**
 * Exibida quando o link não pode mais ser usado. Se este mesmo navegador
 * acabou de confirmar a personalização (link de uso único), ainda mostramos
 * o botão do WhatsApp para que o cliente consiga concluir o envio.
 */
export function LinkUnavailable({ token, message, storeName }: { token: string; message: string; storeName: string }) {
  const saved = useSyncExternalStore(
    noop,
    () => {
      try {
        return sessionStorage.getItem(storageKeys.sent(token));
      } catch {
        return null;
      }
    },
    () => null,
  );
  const success = saved ? (JSON.parse(saved) as SubmitSuccess) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="toldo text-white">
        <div className="mx-auto max-w-2xl px-4 py-3">
          <Logo tone="claro" storeName={storeName} />
        </div>
      </header>
      <div className="toldo-borda" aria-hidden="true" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6">
        {success ? (
          <SendStep token={token} success={success} />
        ) : (
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-milho-100 text-3xl">🧺</div>
            <h1 className="font-display text-2xl font-extrabold">Link indisponível</h1>
            <p className="mt-2 text-tinta/75">{message}</p>
            <p className="mt-4 text-sm text-tinta/60">Fale com a {storeName} pelo WhatsApp para receber um novo link.</p>
          </div>
        )}
      </main>
    </div>
  );
}
