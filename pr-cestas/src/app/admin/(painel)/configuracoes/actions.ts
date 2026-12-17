"use server";

import { revalidatePath } from "next/cache";
import { hashPassword, validatePasswordPolicy, verifyPassword } from "@/lib/auth/password";
import { destroyOtherSessions, requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  adminUserSchema,
  firstError,
  formToObject,
  passwordChangeSchema,
  settingsSchema,
  type ActionResult,
} from "@/lib/validation/admin";

export async function saveSettingsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const data = { ...parsed.data, footerNote: parsed.data.footerNote ?? null };
  await prisma.storeSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Configurações salvas." };
}

/**
 * Troca de senha do administrador logado.
 * Regras: exige a senha atual (impede que alguém com o computador
 * desbloqueado troque a senha), aplica a política mínima e encerra todas as
 * outras sessões abertas, mantendo apenas a atual.
 */
export async function changePasswordAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = passwordChangeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const policyError = validatePasswordPolicy(parsed.data.newPassword);
  if (policyError) return { ok: false, message: policyError };

  const user = await prisma.adminUser.findUnique({ where: { id: admin.id } });
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return { ok: false, message: "Senha atual incorreta." };
  }
  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  await destroyOtherSessions(admin.id, admin.sessionId);
  return { ok: true, message: "Senha alterada. Outras sessões foram encerradas." };
}

/** Cadastra outro administrador. A senha inicial segue a mesma política e é guardada apenas como hash. */
export async function createAdminAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = adminUserSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const policyError = validatePasswordPolicy(parsed.data.password);
  if (policyError) return { ok: false, message: policyError };
  const exists = await prisma.adminUser.findUnique({ where: { email: parsed.data.email } });
  if (exists) return { ok: false, message: "Já existe um administrador com este e-mail." };
  await prisma.adminUser.create({
    data: { name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) },
  });
  revalidatePath("/admin/configuracoes");
  return { ok: true, message: "Administrador cadastrado." };
}

/**
 * Ativa/desativa outro administrador. Ao desativar, todas as sessões dele são
 * apagadas imediatamente. Ninguém pode desativar a própria conta (evita
 * ficar sem acesso ao painel).
 */
export async function toggleAdminAction(adminUserId: string): Promise<void> {
  const admin = await requireAdmin();
  if (adminUserId === admin.id) return;
  const user = await prisma.adminUser.findUnique({ where: { id: adminUserId }, select: { active: true } });
  if (!user) return;
  await prisma.adminUser.update({
    where: { id: adminUserId },
    data: { active: !user.active, failedLoginAttempts: 0, lockedUntil: null },
  });
  if (user.active) await destroyOtherSessions(adminUserId);
  revalidatePath("/admin/configuracoes");
}
