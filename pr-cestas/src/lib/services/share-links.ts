import "server-only";
import { prisma } from "@/lib/db";

export type LinkStatus = "ok" | "not_found" | "inactive" | "expired" | "exhausted" | "basket_inactive";

export const LINK_STATUS_MESSAGES: Record<Exclude<LinkStatus, "ok">, string> = {
  not_found: "Este link não existe. Confira se ele foi copiado por completo.",
  inactive: "Este link foi desativado pela loja.",
  expired: "Este link expirou.",
  exhausted: "Este link já foi utilizado.",
  basket_inactive: "Esta cesta não está disponível no momento.",
};

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{10,64}$/;

/**
 * Valida um link compartilhado. Regras: o token precisa existir, estar ativo,
 * não expirado, com usos disponíveis e a cesta precisa estar ativa.
 * Links que falham em qualquer regra NÃO permitem novas personalizações.
 */
export async function resolveShareLink(token: string) {
  if (!TOKEN_PATTERN.test(token)) return { status: "not_found" as const };
  const link = await prisma.shareLink.findUnique({
    where: { token },
    include: { basket: { select: { id: true, active: true } } },
  });
  if (!link) return { status: "not_found" as const };
  return { status: linkStatus(link), link };
}

export function linkStatus(link: {
  active: boolean;
  expiresAt: Date | null;
  maxUses: number | null;
  useCount: number;
  basket: { active: boolean };
}): LinkStatus {
  if (!link.active) return "inactive";
  if (link.expiresAt && link.expiresAt <= new Date()) return "expired";
  if (link.maxUses != null && link.useCount >= link.maxUses) return "exhausted";
  if (!link.basket.active) return "basket_inactive";
  return "ok";
}

export function publicAppUrl(fallbackOrigin?: string | null): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return configured || fallbackOrigin || "http://localhost:3000";
}

export function shareLinkUrl(token: string, origin?: string | null) {
  return `${publicAppUrl(origin)}/c/${token}`;
}
