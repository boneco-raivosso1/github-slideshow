import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, SESSION_TTL_MS } from "./constants";
import { generateSessionToken, hashToken } from "./tokens";

export interface AdminIdentity {
  id: string;
  name: string;
  email: string;
  sessionId: string;
}

/**
 * Cria uma sessão para o administrador e grava o cookie.
 *
 * Regras de segurança do cookie:
 * - httpOnly: JavaScript do navegador não consegue ler o token (protege contra XSS).
 * - secure (em produção): só trafega por HTTPS.
 * - sameSite "lax": o navegador não envia o cookie em requisições POST vindas
 *   de outros sites (proteção contra CSRF). As Server Actions do Next.js também
 *   conferem o cabeçalho Origin.
 * - O banco guarda apenas o hash do token (ver tokens.ts).
 */
export async function createAdminSession(adminUserId: string): Promise<void> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 300) ?? null;

  await prisma.adminSession.create({
    data: { tokenHash: hashToken(token), adminUserId, expiresAt, userAgent },
  });

  // Remove sessões expiradas do usuário para manter a tabela enxuta.
  await prisma.adminSession.deleteMany({ where: { adminUserId, expiresAt: { lt: new Date() } } });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Lê o cookie e valida a sessão no banco. Retorna null se não houver sessão
 * válida. A validação considera: token existente (comparado pelo hash),
 * sessão não expirada e administrador ainda ativo — assim, desativar um
 * administrador derruba imediatamente todas as suas sessões.
 *
 * `cache` do React garante uma única consulta por requisição, mesmo que
 * layout, página e ações chamem esta função várias vezes.
 */
export const getCurrentAdmin = cache(async (): Promise<AdminIdentity | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;

  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { adminUser: { select: { id: true, name: true, email: true, active: true } } },
  });
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt <= now || !session.adminUser.active) {
    await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  // Atualiza "último uso" no máximo a cada 5 minutos (evita escrita a cada clique).
  if (now.getTime() - session.lastUsedAt.getTime() > 5 * 60 * 1000) {
    await prisma.adminSession
      .update({ where: { id: session.id }, data: { lastUsedAt: now } })
      .catch(() => {});
  }

  return {
    id: session.adminUser.id,
    name: session.adminUser.name,
    email: session.adminUser.email,
    sessionId: session.id,
  };
});

/**
 * Guarda de autorização: deve ser chamada no início de TODA página e Server
 * Action administrativa. Se não houver sessão válida, redireciona para o
 * login. Esta é a verificação definitiva — o proxy (src/proxy.ts) faz apenas
 * uma checagem otimista da existência do cookie.
 */
export async function requireAdmin(): Promise<AdminIdentity> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** Encerra a sessão atual: apaga o registro no banco e o cookie. */
export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
}

/** Encerra todas as sessões de um administrador, exceto (opcionalmente) a atual. Usado ao trocar a senha. */
export async function destroyOtherSessions(adminUserId: string, keepSessionId?: string) {
  await prisma.adminSession.deleteMany({
    where: { adminUserId, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) },
  });
}
