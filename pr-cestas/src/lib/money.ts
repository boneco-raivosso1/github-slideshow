/**
 * Utilitários monetários. Todos os cálculos são feitos em CENTAVOS inteiros
 * para evitar erros de ponto flutuante. O banco armazena Decimal(10,2).
 */

/** Converte um Decimal do Prisma (ou string "12.34") em centavos inteiros, sem usar float. */
export function toCents(value: { toString(): string } | string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Valor monetário inválido");
    return Math.round(value * 100);
  }
  const str = value.toString().trim();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(str);
  if (!match) throw new Error(`Valor monetário inválido: ${str}`);
  const [, sign, intPart, fracRaw = ""] = match;
  const frac = (fracRaw + "00").slice(0, 2);
  // Arredonda a partir da 3ª casa decimal (meio para cima).
  const roundUp = fracRaw.length > 2 && Number(fracRaw[2]) >= 5 ? 1 : 0;
  const cents = Number(intPart) * 100 + Number(frac) + roundUp;
  return sign ? -cents : cents;
}

export function toCentsOrNull(value: { toString(): string } | null | undefined): number | null {
  return value === null || value === undefined ? null : toCents(value);
}

/** Converte centavos em string decimal ("1234.50") para gravar no banco. */
export function centsToDecimalString(cents: number): string {
  if (!Number.isInteger(cents)) throw new Error("Centavos devem ser inteiros");
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Interpreta valores digitados no padrão brasileiro ou internacional:
 * "12", "12,5", "12,50", "1.234,56", "1234.56", "R$ 10,00".
 * Retorna null se o texto for inválido.
 */
export function parseMoneyInput(input: string): number | null {
  let s = input.replace(/R\$/gi, "").replace(/\s/g, "");
  if (!s) return null;
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return toCents(s);
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata centavos como "R$ 1.234,56" (com espaço normal, seguro para WhatsApp). */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100).replace(/\u00a0/g, " ");
}

/** Formata uma diferença com sinal: "+ R$ 5,00", "- R$ 3,00" ou "R$ 0,00". */
export function formatSignedBRL(cents: number): string {
  if (cents === 0) return formatBRL(0);
  return `${cents > 0 ? "+" : "-"} ${formatBRL(Math.abs(cents))}`;
}

/** Valor para preencher campos de formulário: 1234.5 -> "1234,50". */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return centsToDecimalString(cents).replace(".", ",");
}
