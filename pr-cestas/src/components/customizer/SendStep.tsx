"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { formatBRL } from "@/lib/money";
import type { SubmitSuccess } from "./types";

interface SendStepProps {
  token: string;
  success: SubmitSuccess;
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true" fill="currentColor">
      <path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7c-2 0-4-.5-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5 1-1.8.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.8.8a3.3 3.3 0 0 0 2.2-1.5 2.7 2.7 0 0 0 .2-1.5c-.1-.2-.3-.3-.6-.4Z" />
    </svg>
  );
}

/**
 * Última etapa. Importante: NÃO dizemos que o pedido foi recebido — a loja
 * só recebe quando o cliente efetivamente envia a mensagem no WhatsApp.
 */
export function SendStep({ token, success }: SendStepProps) {
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  function markOpened() {
    setOpened(true);
    // Registro informativo (melhor esforço): o cliente tocou no botão do WhatsApp.
    fetch(`/api/customizations/${success.id}/whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      keepalive: true,
    }).catch(() => {});
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(success.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-5 pb-10">
      <div className="rounded-3xl bg-white p-5 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-milho-100 text-3xl">📲</div>
        <p className="text-sm font-bold uppercase tracking-wide text-abobora-600">Último passo</p>
        <h2 className="font-display text-3xl font-extrabold leading-tight">Envie sua cesta pelo WhatsApp</h2>
        <p className="mt-2 text-tinta/75">
          Sua personalização está pronta, mas <strong>a loja só recebe o pedido quando você enviar a mensagem</strong> no
          WhatsApp.
        </p>
        <p className="mt-3 inline-block rounded-full bg-creme-escuro px-3 py-1 text-sm font-bold">
          Código {success.code} · {formatBRL(success.finalPriceCents)}
        </p>
      </div>

      <a
        href={success.whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={markOpened}
        className={buttonClass("whatsapp", "xl", "w-full text-center uppercase tracking-wide")}
      >
        <WhatsAppIcon />
        Enviar minha cesta pelo WhatsApp
      </a>

      {opened && (
        <div role="status" className="animate-fade-up rounded-2xl border-2 border-folha-200 bg-folha-50 p-4 text-sm">
          <p className="font-bold text-folha-800">Abrimos o WhatsApp com a mensagem pronta.</p>
          <p className="mt-1 text-tinta/75">
            Confira o texto e toque em <strong>enviar</strong> na conversa. A PR Frutas e Verduras vai responder por lá para
            confirmar o pedido. Se o WhatsApp não abriu, toque no botão verde novamente.
          </p>
        </div>
      )}

      <details className="rounded-2xl bg-white p-4 shadow-sm">
        <summary className="cursor-pointer font-bold text-folha-700">Ver a mensagem que será enviada</summary>
        <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm text-tinta/80">{success.message}</pre>
        <button type="button" onClick={copyMessage} className={buttonClass("subtle", "sm", "mt-3")}>
          {copied ? "✔ Mensagem copiada" : "Copiar mensagem"}
        </button>
      </details>
    </div>
  );
}
