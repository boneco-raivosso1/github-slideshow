"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { centsToDecimalString } from "@/lib/money";
import { firstError, formToObject, substitutionRuleSchema, type ActionResult } from "@/lib/validation/admin";

function revalidate(productId?: string) {
  revalidatePath("/admin/substituicoes");
  if (productId) revalidatePath(`/admin/produtos/${productId}`);
}

export async function createRuleAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = substitutionRuleSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const d = parsed.data;

  const [from, to, basket] = await Promise.all([
    prisma.product.findUnique({ where: { id: d.fromProductId }, select: { id: true } }),
    prisma.product.findUnique({ where: { id: d.toProductId }, select: { id: true } }),
    d.basketId ? prisma.basket.findUnique({ where: { id: d.basketId }, select: { id: true } }) : null,
  ]);
  if (!from || !to || (d.basketId && !basket)) return { ok: false, message: "Produto ou cesta não encontrado." };

  const duplicate = await prisma.substitutionRule.findFirst({
    where: { fromProductId: d.fromProductId, toProductId: d.toProductId, basketId: d.basketId ?? null },
  });
  const data = {
    fromQuantity: d.fromQuantity,
    toQuantity: d.toQuantity,
    extraCharge: centsToDecimalString(d.extraCharge),
    active: true,
  };
  if (duplicate) {
    await prisma.substitutionRule.update({ where: { id: duplicate.id }, data });
  } else {
    await prisma.substitutionRule.create({
      data: { ...data, fromProductId: d.fromProductId, toProductId: d.toProductId, basketId: d.basketId ?? null },
    });
  }
  revalidate(d.fromProductId);
  return { ok: true, message: duplicate ? "Regra existente atualizada." : "Troca cadastrada." };
}

export async function toggleRuleAction(ruleId: string): Promise<void> {
  await requireAdmin();
  const rule = await prisma.substitutionRule.findUnique({ where: { id: ruleId } });
  if (rule) await prisma.substitutionRule.update({ where: { id: ruleId }, data: { active: !rule.active } });
  revalidate(rule?.fromProductId);
}

export async function deleteRuleAction(ruleId: string): Promise<void> {
  await requireAdmin();
  const rule = await prisma.substitutionRule.findUnique({ where: { id: ruleId } });
  if (rule) await prisma.substitutionRule.delete({ where: { id: ruleId } });
  revalidate(rule?.fromProductId);
}
