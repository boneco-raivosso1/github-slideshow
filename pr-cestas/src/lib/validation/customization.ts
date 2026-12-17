import { z } from "zod";

/** Dados aceitos da página do cliente. Note que NÃO há nenhum campo de preço. */
export const customizationRequestSchema = z.object({
  token: z.string().min(10).max(64),
  customerName: z
    .string()
    .trim()
    .min(2, "Informe seu nome.")
    .max(80, "Nome muito longo."),
  customerPhone: z.string().trim().max(30).optional().nullable(),
  notes: z.string().trim().max(500, "Observação muito longa.").optional().nullable(),
  confirmed: z.literal(true, { error: "Confirme que as alterações estão corretas." }),
  selection: z.object({
    lines: z
      .array(
        z.object({
          basketItemId: z.string().min(1).max(40),
          quantity: z.number().int().min(0).max(999),
          replacementProductId: z.string().min(1).max(40).nullable().optional(),
        }),
      )
      .max(200),
    extras: z
      .array(z.object({ productId: z.string().min(1).max(40), quantity: z.number().int().min(0).max(999) }))
      .max(200),
  }),
});

export type CustomizationRequest = z.infer<typeof customizationRequestSchema>;
