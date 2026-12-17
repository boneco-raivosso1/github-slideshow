"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { centsToDecimalString } from "@/lib/money";
import {
  basketItemSchema,
  basketSchema,
  firstError,
  formToObject,
  slugify,
  type ActionResult,
} from "@/lib/validation/admin";

const dec = (v: number | undefined) => (v === undefined ? null : centsToDecimalString(v));

async function uniqueSlug(base: string, ignoreId?: string): Promise<string> {
  const root = base || "cesta";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const existing = await prisma.basket.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing || existing.id === ignoreId) return candidate;
  }
  return `${root}-${Date.now()}`;
}

function basketData(d: ReturnType<typeof basketSchema.parse>) {
  return {
    name: d.name,
    description: d.description ?? null,
    kitType: d.kitType,
    originalPrice: centsToDecimalString(d.originalPrice),
    active: d.active,
    customizationMode: d.customizationMode,
    allowRemovals: d.allowRemovals,
    allowIncreases: d.allowIncreases,
    allowSubstitutions: d.allowSubstitutions,
    allowExtraProducts: d.allowExtraProducts,
    minTotalUnits: d.minTotalUnits ?? null,
    maxTotalUnits: d.maxTotalUnits ?? null,
    valueTolerance: dec(d.valueTolerance),
    removalDiscountPercent: d.removalDiscountPercent,
    maxDiscount: dec(d.maxDiscount),
    minFinalPrice: dec(d.minFinalPrice),
  };
}

export async function createBasketAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = basketSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const slug = await uniqueSlug(parsed.data.slug ?? slugify(parsed.data.name));
  const basket = await prisma.basket.create({ data: { ...basketData(parsed.data), slug } });
  revalidatePath("/admin/cestas");
  redirect(`/admin/cestas/${basket.id}?criada=1`);
}

export async function updateBasketAction(basketId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = basketSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const existing = await prisma.basket.findUnique({ where: { id: basketId }, select: { slug: true } });
  if (!existing) return { ok: false, message: "Cesta não encontrada." };
  const slug = parsed.data.slug ? await uniqueSlug(parsed.data.slug, basketId) : existing.slug;
  await prisma.basket.update({ where: { id: basketId }, data: { ...basketData(parsed.data), slug } });
  revalidatePath("/admin/cestas");
  revalidatePath(`/admin/cestas/${basketId}`);
  return { ok: true, message: "Cesta salva." };
}

export async function toggleBasketAction(basketId: string): Promise<void> {
  await requireAdmin();
  const basket = await prisma.basket.findUnique({ where: { id: basketId }, select: { active: true } });
  if (basket) await prisma.basket.update({ where: { id: basketId }, data: { active: !basket.active } });
  revalidatePath("/admin/cestas");
  revalidatePath(`/admin/cestas/${basketId}`);
}

/** Duplica a cesta (dados, regras e itens) — útil para criar variações e novos kits. */
export async function duplicateBasketAction(basketId: string): Promise<void> {
  await requireAdmin();
  const basket = await prisma.basket.findUnique({ where: { id: basketId }, include: { items: true } });
  if (!basket) return;
  const { id: _id, createdAt: _c, updatedAt: _u, items, slug, name, ...rest } = basket;
  void _id; void _c; void _u;
  const copy = await prisma.basket.create({
    data: {
      ...rest,
      name: `${name} (cópia)`,
      slug: await uniqueSlug(`${slug}-copia`),
      active: false,
      items: {
        create: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          minQuantity: i.minQuantity,
          maxQuantity: i.maxQuantity,
          substitutable: i.substitutable,
          sortOrder: i.sortOrder,
        })),
      },
    },
  });
  revalidatePath("/admin/cestas");
  redirect(`/admin/cestas/${copy.id}`);
}

export async function saveBasketItemAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = basketItemSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const d = parsed.data;
  const [basket, product] = await Promise.all([
    prisma.basket.findUnique({ where: { id: d.basketId }, select: { id: true, _count: { select: { items: true } } } }),
    prisma.product.findUnique({ where: { id: d.productId }, select: { id: true } }),
  ]);
  if (!basket || !product) return { ok: false, message: "Cesta ou produto não encontrado." };

  const data = {
    quantity: d.quantity,
    minQuantity: d.minQuantity,
    maxQuantity: d.maxQuantity ?? null,
    substitutable: d.substitutable,
  };
  const existing = await prisma.basketItem.findUnique({
    where: { basketId_productId: { basketId: d.basketId, productId: d.productId } },
  });
  if (existing) {
    await prisma.basketItem.update({
      where: { id: existing.id },
      data: { ...data, ...(d.sortOrder !== undefined ? { sortOrder: d.sortOrder } : {}) },
    });
  } else {
    await prisma.basketItem.create({
      data: { ...data, basketId: d.basketId, productId: d.productId, sortOrder: d.sortOrder ?? basket._count.items + 1 },
    });
  }
  revalidatePath(`/admin/cestas/${d.basketId}`);
  return { ok: true, message: existing ? "Item atualizado." : "Produto adicionado à cesta." };
}

export async function removeBasketItemAction(itemId: string): Promise<void> {
  await requireAdmin();
  const item = await prisma.basketItem.findUnique({ where: { id: itemId }, select: { basketId: true } });
  if (!item) return;
  await prisma.basketItem.delete({ where: { id: itemId } });
  revalidatePath(`/admin/cestas/${item.basketId}`);
}
