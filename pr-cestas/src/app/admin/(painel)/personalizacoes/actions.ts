"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

const statusSchema = z.enum(["APPROVED", "CANCELED", "CONFIRMED"]);

/** A loja marca o pedido como aprovado/cancelado depois de conversar com o cliente no WhatsApp. */
export async function setCustomizationStatusAction(id: string, status: string): Promise<void> {
  await requireAdmin();
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return;
  await prisma.basketCustomization.updateMany({
    where: { id },
    data: { status: parsed.data, statusUpdatedAt: new Date() },
  });
  revalidatePath("/admin/personalizacoes");
  revalidatePath(`/admin/personalizacoes/${id}`);
}
