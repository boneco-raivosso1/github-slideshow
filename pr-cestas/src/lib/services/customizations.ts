import "server-only";
import { prisma } from "@/lib/db";
import { generateCustomizationCode } from "@/lib/auth/tokens";
import { centsToDecimalString } from "@/lib/money";
import { normalizeBrazilPhone } from "@/lib/phone";
import { evaluateCustomization } from "@/lib/pricing/engine";
import type { EvaluationResult } from "@/lib/pricing/types";
import type { CustomizationRequest } from "@/lib/validation/customization";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { loadBasketView } from "./catalog";
import { getStoreSettings } from "./settings";
import { LINK_STATUS_MESSAGES, resolveShareLink } from "./share-links";

export type CreateCustomizationResult =
  | {
      ok: true;
      id: string;
      code: string;
      whatsappUrl: string;
      message: string;
      result: EvaluationResult;
    }
  | { ok: false; status: number; errors: string[] };

class LinkExhaustedError extends Error {}

/**
 * Registra a personalização confirmada pelo cliente.
 * Todos os valores são recalculados aqui a partir do banco de dados.
 */
export async function createCustomization(
  input: CustomizationRequest,
  meta: { userAgent?: string | null },
): Promise<CreateCustomizationResult> {
  const resolved = await resolveShareLink(input.token);
  if (resolved.status !== "ok") {
    return { ok: false, status: 410, errors: [LINK_STATUS_MESSAGES[resolved.status]] };
  }
  const link = resolved.link;

  const view = await loadBasketView(link.basketId);
  if (!view) return { ok: false, status: 404, errors: ["Cesta não encontrada."] };

  const result = evaluateCustomization(view.context, input.selection);
  if (!result.ok) return { ok: false, status: 422, errors: result.errors };

  const settings = await getStoreSettings();
  const storePhone = normalizeBrazilPhone(settings.whatsappNumber);
  if (!storePhone) {
    return {
      ok: false,
      status: 503,
      errors: ["A loja ainda não configurou o número de WhatsApp. Tente novamente mais tarde."],
    };
  }

  // Telefone: obrigatório, exceto quando o link já foi gerado com o telefone do cliente.
  let customerPhone: string | null = null;
  if (input.customerPhone) {
    customerPhone = normalizeBrazilPhone(input.customerPhone);
    if (!customerPhone) {
      return { ok: false, status: 422, errors: ["Telefone inválido. Use DDD + número, ex.: (41) 99999-9999."] };
    }
  } else if (link.customerPhone) {
    customerPhone = link.customerPhone;
  } else {
    return { ok: false, status: 422, errors: ["Informe um telefone para contato."] };
  }

  const customerName = input.customerName.replace(/\s+/g, " ").trim();
  const notes = input.notes?.trim() || null;
  const t = result.totals;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCustomizationCode();
    const message = buildWhatsAppMessage({
      code,
      basketName: view.name,
      kitType: view.kitType,
      customerName,
      customerPhone,
      notes,
      result,
    });
    try {
      const created = await prisma.$transaction(async (tx) => {
        // Incremento condicional: evita que dois envios simultâneos ultrapassem o limite de usos.
        const updated = await tx.shareLink.updateMany({
          where: {
            id: link.id,
            active: true,
            ...(link.maxUses != null ? { useCount: { lt: link.maxUses } } : {}),
          },
          data: { useCount: { increment: 1 }, lastUsedAt: new Date() },
        });
        if (updated.count === 0) throw new LinkExhaustedError();

        const existingCustomer = await tx.customer.findFirst({
          where: { phone: customerPhone },
          orderBy: { createdAt: "desc" },
        });
        const customer = existingCustomer
          ? await tx.customer.update({ where: { id: existingCustomer.id }, data: { name: customerName } })
          : await tx.customer.create({ data: { name: customerName, phone: customerPhone } });

        return tx.basketCustomization.create({
          data: {
            code,
            shareLinkId: link.id,
            basketId: view.id,
            customerId: customer.id,
            mode: view.context.rules.mode,
            basketName: view.name,
            originalPrice: centsToDecimalString(t.originalPriceCents),
            originalItemsValue: centsToDecimalString(t.originalItemsValueCents),
            finalItemsValue: centsToDecimalString(t.finalItemsValueCents),
            discount: centsToDecimalString(t.discountCents),
            surcharge: centsToDecimalString(t.surchargeCents),
            substitutionFees: centsToDecimalString(t.substitutionFeesCents),
            finalPrice: centsToDecimalString(t.finalPriceCents),
            difference: centsToDecimalString(t.differenceCents),
            changes: result.changes,
            notes,
            whatsappNumber: storePhone,
            whatsappMessage: message,
            userAgent: meta.userAgent?.slice(0, 300) ?? null,
            items: {
              create: result.items.map((item, index) => ({
                productId: item.productId,
                productName: item.productName,
                unit: item.unit,
                unitPrice: centsToDecimalString(item.unitPriceCents),
                originalQuantity: item.originalQuantity,
                finalQuantity: item.finalQuantity,
                changeType: item.changeType,
                replacedProductId: item.replacedProductId,
                replacedProductName: item.replacedProductName,
                replacedQuantity: item.replacedQuantity,
                extraCharge: centsToDecimalString(item.extraChargeCents),
                lineTotal: centsToDecimalString(item.lineTotalCents),
                sortOrder: index,
              })),
            },
          },
          select: { id: true, code: true },
        });
      });
      return {
        ok: true,
        id: created.id,
        code: created.code,
        message,
        whatsappUrl: buildWhatsAppUrl(storePhone, message),
        result,
      };
    } catch (error) {
      if (error instanceof LinkExhaustedError) {
        return { ok: false, status: 410, errors: [LINK_STATUS_MESSAGES.exhausted] };
      }
      // Colisão do código único: tenta outro código.
      if ((error as { code?: string }).code === "P2002") continue;
      throw error;
    }
  }
  return { ok: false, status: 500, errors: ["Não foi possível registrar a personalização. Tente novamente."] };
}
