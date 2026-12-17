import { createHash, randomBytes } from "node:crypto";

/**
 * Gera um token aleatório criptograficamente seguro (256 bits), codificado
 * em base64url. Usado como valor do cookie de sessão.
 */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Hash SHA-256 do token. O banco guarda somente o hash: se o banco vazar,
 * os tokens não podem ser usados para entrar no painel. SHA-256 (rápido) é
 * adequado aqui porque o token já tem alta entropia, ao contrário de senhas.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Token de link público para clientes (128 bits, não sequencial e impossível de adivinhar). */
export function generateShareToken(): string {
  return randomBytes(16).toString("base64url");
}

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // sem 0/O/1/I/L para evitar confusão

/** Código curto e legível da personalização, ex.: PR-7K3F9Q. */
export function generateCustomizationCode(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `PR-${code}`;
}
