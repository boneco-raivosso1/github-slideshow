import { z } from "zod";
import { parseMoneyInput } from "@/lib/money";
import { normalizeBrazilPhone } from "@/lib/phone";

/** Resultado padrão das Server Actions do painel. */
export interface ActionResult {
  ok: boolean;
  message: string;
}

export const initialActionResult: ActionResult = { ok: false, message: "" };

// ---- Leitura de FormData ----------------------------------------------------

export function formToObject(fd: FormData): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string") out[key] = value.trim();
  }
  return out;
}

const emptyToUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().max(max, `Máximo de ${max} caracteres.`).optional());

const requiredText = (label: string, min: number, max: number) =>
  z
    .string({ error: `Informe ${label}.` })
    .trim()
    .min(min, `Informe ${label}.`)
    .max(max, `${label[0]!.toUpperCase()}${label.slice(1)}: máximo de ${max} caracteres.`);

/** Dinheiro digitado ("12,50") -> centavos. */
const money = (label: string, { allowZero = false } = {}) =>
  z.string({ error: `Informe ${label}.` }).transform((v, ctx) => {
    const cents = parseMoneyInput(v);
    if (cents === null || (!allowZero && cents <= 0)) {
      ctx.addIssue({ code: "custom", message: `Valor inválido para ${label}. Use o formato 12,50.` });
      return z.NEVER;
    }
    if (cents > 99_999_999) {
      ctx.addIssue({ code: "custom", message: `Valor muito alto para ${label}.` });
      return z.NEVER;
    }
    return cents;
  });

const optionalMoney = (label: string) =>
  z.preprocess(emptyToUndefined, money(label, { allowZero: true }).optional());

const int = (label: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${label}: informe um número.` })
    .int(`${label}: use um número inteiro.`)
    .min(min, `${label}: mínimo ${min}.`)
    .max(max, `${label}: máximo ${max}.`);

const optionalInt = (label: string, min: number, max: number) => z.preprocess(emptyToUndefined, int(label, min, max).optional());

const id = z.string().min(1).max(40);

// ---- Produtos ---------------------------------------------------------------

export const productSchema = z.object({
  name: requiredText("o nome", 2, 120),
  description: optionalText(500),
  category: optionalText(60),
  unit: requiredText("a unidade de medida", 1, 30),
  price: money("o preço"),
  icon: optionalText(16),
  imageUrl: z.preprocess(
    emptyToUndefined,
    z
      .url({ protocol: /^https$/, error: "A URL da imagem deve começar com https://" })
      .max(500)
      .optional(),
  ),
  removeImage: checkbox,
  active: checkbox,
  allowAsAddition: checkbox,
  maxQuantityPerOrder: optionalInt("Limite por pedido", 1, 999),
});

// ---- Cestas -----------------------------------------------------------------

export const KIT_TYPES = ["CESTA_BASICA", "KIT_CARNES", "KIT_FRUTAS", "KIT_VERDURAS", "KIT_HORTIFRUTI", "OUTRO"] as const;
export const MODES = ["EQUIVALENT_VALUE", "REMOVAL_DISCOUNT", "FREE_FIXED_PRICE"] as const;

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const basketSchema = z
  .object({
    name: requiredText("o nome", 2, 120),
    slug: z.preprocess(emptyToUndefined, z.string().max(60).regex(/^[a-z0-9-]+$/, "Identificador: use letras minúsculas, números e hífen.").optional()),
    description: optionalText(1000),
    kitType: z.enum(KIT_TYPES, { error: "Tipo de kit inválido." }),
    originalPrice: money("o preço da cesta"),
    active: checkbox,
    customizationMode: z.enum(MODES, { error: "Modalidade inválida." }),
    allowRemovals: checkbox,
    allowIncreases: checkbox,
    allowSubstitutions: checkbox,
    allowExtraProducts: checkbox,
    minTotalUnits: optionalInt("Mínimo de itens", 1, 9999),
    maxTotalUnits: optionalInt("Máximo de itens", 1, 9999),
    valueTolerance: optionalMoney("a tolerância de valor"),
    removalDiscountPercent: int("Percentual de desconto", 0, 100),
    maxDiscount: optionalMoney("o desconto máximo"),
    minFinalPrice: optionalMoney("o preço mínimo"),
  })
  .refine((d) => d.minTotalUnits == null || d.maxTotalUnits == null || d.minTotalUnits <= d.maxTotalUnits, {
    message: "O mínimo de itens não pode ser maior que o máximo.",
  });

export const basketItemSchema = z
  .object({
    basketId: id,
    productId: id,
    quantity: int("Quantidade", 1, 999),
    minQuantity: int("Quantidade mínima", 0, 999),
    maxQuantity: optionalInt("Quantidade máxima", 1, 999),
    substitutable: checkbox,
    sortOrder: z.preprocess(emptyToUndefined, int("Ordem", 0, 9999).optional()),
  })
  .refine((d) => d.minQuantity <= d.quantity, { message: "A quantidade mínima não pode ser maior que a original." })
  .refine((d) => d.maxQuantity == null || d.maxQuantity >= d.quantity, {
    message: "A quantidade máxima não pode ser menor que a original.",
  });

// ---- Regras de substituição -------------------------------------------------

export const substitutionRuleSchema = z
  .object({
    fromProductId: id,
    toProductId: id,
    basketId: z.preprocess(emptyToUndefined, id.optional()),
    fromQuantity: int("Quantidade do original", 1, 99),
    toQuantity: int("Quantidade do substituto", 1, 99),
    extraCharge: z.preprocess((v) => (v === "" || v == null ? "0" : v), money("a taxa de troca", { allowZero: true })),
  })
  .refine((d) => d.fromProductId !== d.toProductId, { message: "Escolha produtos diferentes." });

// ---- Links ------------------------------------------------------------------

const phoneField = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .transform((v, ctx) => {
      const n = normalizeBrazilPhone(v);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Telefone inválido. Use DDD + número." });
        return z.NEVER;
      }
      return n;
    })
    .optional(),
);

export const shareLinkSchema = z.object({
  basketId: id,
  label: optionalText(80),
  customerName: optionalText(80),
  customerPhone: phoneField,
  expiresAt: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .transform((v, ctx) => {
        // datetime-local vem sem fuso; interpretamos no horário de Brasília (UTC-3).
        const date = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(v) ? v : `${v}-03:00`);
        if (Number.isNaN(date.getTime())) {
          ctx.addIssue({ code: "custom", message: "Data de expiração inválida." });
          return z.NEVER;
        }
        if (date <= new Date()) {
          ctx.addIssue({ code: "custom", message: "A data de expiração deve estar no futuro." });
          return z.NEVER;
        }
        return date;
      })
      .optional(),
  ),
  maxUses: optionalInt("Limite de usos", 1, 10000),
});

// ---- Configurações ----------------------------------------------------------

export const settingsSchema = z.object({
  storeName: requiredText("o nome da loja", 2, 80),
  whatsappNumber: z.string().transform((v, ctx) => {
    const n = normalizeBrazilPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Número de WhatsApp inválido. Use DDD + número, ex.: (41) 99999-9999." });
      return z.NEVER;
    }
    return n;
  }),
  footerNote: optionalText(200),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual."),
    newPassword: z.string(),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "A confirmação não confere com a nova senha." });

export const adminUserSchema = z.object({
  name: requiredText("o nome", 2, 80),
  email: z.email("E-mail inválido.").max(120).transform((v) => v.toLowerCase()),
  password: z.string(),
});

/** Primeira mensagem de erro do Zod, para exibir no formulário. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos.";
}
