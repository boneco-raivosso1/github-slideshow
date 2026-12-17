import { formatBRL, formatSignedBRL } from "./money";
import { formatPhone } from "./phone";
import type { EvaluationResult } from "./pricing/types";
import { formatQuantity } from "./units";

export type KitTypeValue =
  | "CESTA_BASICA"
  | "KIT_CARNES"
  | "KIT_FRUTAS"
  | "KIT_VERDURAS"
  | "KIT_HORTIFRUTI"
  | "OUTRO";

export const KIT_TYPE_LABELS: Record<KitTypeValue, string> = {
  CESTA_BASICA: "Cesta básica",
  KIT_CARNES: "Kit de carnes",
  KIT_FRUTAS: "Kit de frutas",
  KIT_VERDURAS: "Kit de verduras",
  KIT_HORTIFRUTI: "Kit hortifrúti",
  OUTRO: "Kit",
};

const KIT_PHRASE: Record<KitTypeValue, string> = {
  CESTA_BASICA: "da minha cesta básica",
  KIT_CARNES: "do meu kit de carnes",
  KIT_FRUTAS: "do meu kit de frutas",
  KIT_VERDURAS: "do meu kit de verduras",
  KIT_HORTIFRUTI: "do meu kit hortifrúti",
  OUTRO: "do meu kit",
};

export interface WhatsAppMessageInput {
  code: string;
  basketName: string;
  kitType: KitTypeValue;
  customerName: string;
  customerPhone: string | null;
  notes: string | null;
  result: Pick<EvaluationResult, "finalProducts" | "changes" | "totals">;
}

/** Monta o texto enviado ao WhatsApp da loja, no modelo definido pela empresa. */
export function buildWhatsAppMessage(input: WhatsAppMessageInput): string {
  const { result } = input;
  const lines: string[] = [];
  lines.push(`Olá! Gostaria de confirmar a personalização ${KIT_PHRASE[input.kitType]}.`);
  lines.push("");
  lines.push(`Código: ${input.code}`);
  lines.push(`Nome: ${input.customerName}`);
  if (input.customerPhone) lines.push(`Telefone: ${formatPhone(input.customerPhone)}`);
  lines.push("");
  lines.push(`Cesta: ${input.basketName}`);
  lines.push("");
  lines.push("PRODUTOS FINAIS:");
  for (const p of result.finalProducts) {
    lines.push(`- ${p.name}: ${formatQuantity(p.quantity, p.unit)}.`);
  }
  lines.push("");
  lines.push("ALTERAÇÕES:");
  if (result.changes.length === 0) lines.push("- Nenhuma alteração.");
  for (const c of result.changes) lines.push(`- ${c}`);
  lines.push("");
  const t = result.totals;
  lines.push(`Valor original: ${formatBRL(t.originalPriceCents)}`);
  if (t.differenceCents !== 0) lines.push(`Diferença: ${formatSignedBRL(t.differenceCents)}`);
  lines.push(`Valor final: ${formatBRL(t.finalPriceCents)}`);
  if (input.notes) {
    lines.push("");
    lines.push(`Observações: ${input.notes}`);
  }
  lines.push("");
  lines.push("Aguardo confirmação!");
  return lines.join("\n");
}

/** Link oficial do WhatsApp (wa.me) com a mensagem codificada. */
export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const digits = phoneDigits.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Link para o administrador compartilhar uma URL (sem destinatário fixo, ou para um cliente). */
export function buildShareUrl(text: string, phoneDigits?: string | null): string {
  const base = phoneDigits ? `https://wa.me/${phoneDigits.replace(/\D/g, "")}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
