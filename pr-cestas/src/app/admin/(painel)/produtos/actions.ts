"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { centsToDecimalString } from "@/lib/money";
import { cleanupOrphanImages, storeUploadedImage } from "@/lib/services/images";
import { firstError, formToObject, productSchema, type ActionResult } from "@/lib/validation/admin";

async function handleImage(formData: FormData): Promise<{ imageId?: string; error?: string }> {
  const file = formData.get("imageFile");
  if (!(file instanceof File) || file.size === 0) return {};
  try {
    return { imageId: await storeUploadedImage(file) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function createProductAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = productSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const image = await handleImage(formData);
  if (image.error) return { ok: false, message: image.error };
  const d = parsed.data;
  const product = await prisma.product.create({
    data: {
      name: d.name,
      description: d.description ?? null,
      category: d.category ?? null,
      unit: d.unit,
      price: centsToDecimalString(d.price),
      icon: d.icon ?? null,
      imageUrl: d.imageUrl ?? null,
      imageId: image.imageId ?? null,
      active: d.active,
      allowAsAddition: d.allowAsAddition,
      maxQuantityPerOrder: d.maxQuantityPerOrder ?? null,
    },
  });
  revalidatePath("/admin/produtos");
  redirect(`/admin/produtos/${product.id}?criado=1`);
}

export async function updateProductAction(productId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = productSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const image = await handleImage(formData);
  if (image.error) return { ok: false, message: image.error };
  const d = parsed.data;
  const existing = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!existing) return { ok: false, message: "Produto não encontrado." };

  await prisma.product.update({
    where: { id: productId },
    data: {
      name: d.name,
      description: d.description ?? null,
      category: d.category ?? null,
      unit: d.unit,
      price: centsToDecimalString(d.price),
      icon: d.icon ?? null,
      imageUrl: d.imageUrl ?? null,
      ...(image.imageId ? { imageId: image.imageId } : d.removeImage ? { imageId: null } : {}),
      active: d.active,
      allowAsAddition: d.allowAsAddition,
      maxQuantityPerOrder: d.maxQuantityPerOrder ?? null,
    },
  });
  if (image.imageId || d.removeImage) await cleanupOrphanImages();
  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produtos/${productId}`);
  return { ok: true, message: "Produto salvo." };
}

export async function toggleProductAction(productId: string): Promise<void> {
  await requireAdmin();
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { active: true } });
  if (product) await prisma.product.update({ where: { id: productId }, data: { active: !product.active } });
  revalidatePath("/admin/produtos");
}

/**
 * Exclui definitivamente um produto. Só é permitido se ele não faz parte de
 * nenhuma cesta (o histórico das personalizações guarda nome e preço, então
 * não depende do produto). Caso contrário, use "Desativar".
 */
export async function deleteProductAction(productId: string, _prev: ActionResult): Promise<ActionResult> {
  await requireAdmin();
  const inBaskets = await prisma.basketItem.count({ where: { productId } });
  if (inBaskets > 0) {
    return { ok: false, message: "Este produto está em uma ou mais cestas. Retire-o das cestas ou apenas desative-o." };
  }
  await prisma.product.delete({ where: { id: productId } }).catch(() => null);
  await cleanupOrphanImages();
  revalidatePath("/admin/produtos");
  redirect("/admin/produtos");
}
