"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authenticateAdmin } from "@/lib/auth/login";
import { checkRateLimit, clientIpFromHeaders } from "@/lib/auth/rate-limit";
import { createAdminSession, destroyCurrentSession } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/validation/admin";

const loginSchema = z.object({
  email: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(200),
});

/**
 * Server Action de login.
 *
 * Camadas de proteção:
 * 1. Limite por IP (10 tentativas a cada 15 min) contra robôs testando senhas.
 * 2. Bloqueio da conta no banco após 5 erros seguidos (ver authenticateAdmin).
 * 3. Mensagem genérica, sem revelar se o e-mail existe.
 * 4. Sessão nova a cada login (token aleatório; ver createAdminSession), o que
 *    impede reaproveitar um cookie antigo ("session fixation").
 */
export async function loginAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const ip = clientIpFromHeaders(await headers());
  if (!checkRateLimit(`login:${ip}`, 10, 15 * 60 * 1000)) {
    return { ok: false, message: "Muitas tentativas. Aguarde 15 minutos e tente novamente." };
  }

  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, message: "Informe e-mail e senha." };

  const result = await authenticateAdmin(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return {
      ok: false,
      message:
        result.reason === "locked"
          ? "Conta bloqueada temporariamente por excesso de tentativas. Tente novamente em 15 minutos."
          : "E-mail ou senha inválidos.",
    };
  }

  await createAdminSession(result.adminUserId);
  redirect("/admin");
}

/** Encerra a sessão (apaga do banco e remove o cookie) e volta ao login. */
export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/admin/login");
}
