/**
 * Normaliza telefones brasileiros para o formato internacional usado pelo
 * WhatsApp (somente dígitos, com DDI 55). Retorna null se inválido.
 * Aceita: "(41) 99999-9999", "41999999999", "+55 41 99999-9999", "5541999999999".
 */
export function normalizeBrazilPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const explicitInternational = /^\s*(\+|00)/.test(input);
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Sem "+": número nacional (DDD + número) recebe o DDI 55.
  if (!explicitInternational && (digits.length === 10 || digits.length === 11)) digits = `55${digits}`;
  if (!digits.startsWith("55")) return null;
  if (digits.length !== 12 && digits.length !== 13) return null;
  const ddd = Number(digits.slice(2, 4));
  if (ddd < 11 || ddd > 99) return null;
  // Celulares (9 dígitos) começam com 9.
  if (digits.length === 13 && digits[4] !== "9") return null;
  return digits;
}

/** Formata "5541999999999" -> "(41) 99999-9999". */
export function formatPhone(digits: string | null | undefined): string {
  if (!digits) return "";
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return digits;
}
