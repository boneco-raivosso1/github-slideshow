import "server-only";
import { prisma } from "@/lib/db";
import { LOCKOUT_MS, MAX_FAILED_LOGINS } from "./constants";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "./password";

export type LoginResult =
  | { ok: true; adminUserId: string }
  | { ok: false; reason: "invalid" | "locked" };

/**
 * Verifica e-mail e senha de um administrador.
 *
 * Regras de segurança:
 * - Mensagem de erro genérica ("e-mail ou senha inválidos"): não revelamos se
 *   o e-mail existe.
 * - Quando o e-mail não existe, ainda executamos o bcrypt com um hash falso
 *   para manter o tempo de resposta semelhante.
 * - Após MAX_FAILED_LOGINS erros seguidos, a conta fica bloqueada por
 *   LOCKOUT_MS, mesmo que a senha correta seja informada nesse período.
 *   O bloqueio é salvo no banco, valendo para todas as instâncias do servidor.
 * - Um login bem-sucedido zera o contador de falhas.
 * - Contas desativadas nunca conseguem entrar.
 */
export async function authenticateAdmin(emailInput: string, password: string): Promise<LoginResult> {
  const email = emailInput.trim().toLowerCase();
  const user = await prisma.adminUser.findUnique({ where: { email } });

  if (!user || !user.active) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    return { ok: false, reason: "invalid" };
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    return { ok: false, reason: "locked" };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    // Se o bloqueio anterior já expirou, recomeça a contagem.
    const previous = user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedLoginAttempts;
    const attempts = previous + 1;
    const lock = attempts >= MAX_FAILED_LOGINS;
    await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(now.getTime() + LOCKOUT_MS) : null,
      },
    });
    return { ok: false, reason: lock ? "locked" : "invalid" };
  }

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now },
  });
  return { ok: true, adminUserId: user.id };
}
