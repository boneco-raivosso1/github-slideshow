"use server";

import { revalidatePath } from "next/cache";
import { generateShareToken } from "@/lib/auth/tokens";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { firstError, formToObject, shareLinkSchema, type ActionResult } from "@/lib/validation/admin";

export async function createShareLinkAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = shareLinkSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const d = parsed.data;
  const basket = await prisma.basket.findUnique({ where: { id: d.basketId }, select: { id: true, active: true } });
  if (!basket) return { ok: false, message: "Cesta não encontrada." };

  await prisma.shareLink.create({
    data: {
      token: generateShareToken(),
      basketId: d.basketId,
      label: d.label ?? null,
      customerName: d.customerName ?? null,
      customerPhone: d.customerPhone ?? null,
      expiresAt: d.expiresAt ?? null,
      maxUses: d.maxUses ?? null,
      createdById: admin.id,
    },
  });
  revalidatePath("/admin/links");
  return {
    ok: true,
    message: basket.active
      ? "Link criado! Copie e envie pelo WhatsApp."
      : "Link criado, mas a cesta está inativa: ative-a para o link funcionar.",
  };
}

/** Ativa/desativa um link. Links desativados não permitem novas personalizações. */
export async function toggleShareLinkAction(linkId: string): Promise<void> {
  await requireAdmin();
  const link = await prisma.shareLink.findUnique({ where: { id: linkId }, select: { active: true } });
  if (link) await prisma.shareLink.update({ where: { id: linkId }, data: { active: !link.active } });
  revalidatePath("/admin/links");
}
