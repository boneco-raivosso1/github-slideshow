import bcrypt from "bcryptjs";

/**
 * Hash de senhas com bcrypt.
 *
 * Regras de segurança:
 * - A senha nunca é salva em texto puro; guardamos apenas o hash bcrypt,
 *   que já inclui um "salt" aleatório (duas senhas iguais geram hashes diferentes).
 * - Custo 12: lento o bastante para dificultar ataques de força bruta caso o
 *   banco vaze, mas rápido o bastante para um login (~250 ms).
 */
const BCRYPT_COST = 12;

/** Política mínima: 10 caracteres. Frases longas são mais seguras que senhas curtas complexas. */
export const MIN_PASSWORD_LENGTH = 10;

export function validatePasswordPolicy(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password.length > 200) return "A senha é longa demais.";
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Compara a senha digitada com o hash salvo. bcrypt.compare faz a comparação
 * em tempo constante, evitando ataques de temporização.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Hash "falso" usado quando o e-mail não existe: fazemos a comparação mesmo
 * assim para que o tempo de resposta seja parecido, impedindo que um atacante
 * descubra quais e-mails estão cadastrados medindo o tempo do login.
 */
export const DUMMY_PASSWORD_HASH = "$2b$12$2W9DmRZIRFYzx6XX2pWzyeR4wVxny4nJ90PKGbrelFvR6Kn3lHKP.";
