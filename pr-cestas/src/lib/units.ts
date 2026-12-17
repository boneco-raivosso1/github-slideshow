const IRREGULAR: Record<string, string> = {
  "pão": "pães",
  "mão": "mãos",
  "maço": "maços",
  "dúzia": "dúzias",
  "kg": "kg",
  "g": "g",
  "ml": "ml",
  "l": "L",
  "L": "L",
  "un": "un",
  "un.": "un.",
};

/** Pluraliza unidades de medida em português (regra simples + exceções). */
export function pluralizeUnit(unit: string, quantity: number): string {
  const u = unit.trim();
  if (quantity === 1 || !u) return u;
  if (IRREGULAR[u] !== undefined) return IRREGULAR[u];
  const lower = u.toLowerCase();
  if (/ão$/.test(lower)) return `${u.slice(0, -2)}ões`;
  if (/[aeiouáéíóúâêô]$/.test(lower)) return `${u}s`;
  if (/[rsz]$/.test(lower)) return lower.endsWith("s") ? u : `${u}es`;
  if (/l$/.test(lower)) return `${u.slice(0, -1)}is`;
  if (/m$/.test(lower)) return `${u.slice(0, -1)}ns`;
  return u;
}

/** "3 pacotes", "1 kg" */
export function formatQuantity(quantity: number, unit: string): string {
  return `${quantity} ${pluralizeUnit(unit, quantity)}`;
}
