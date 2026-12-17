/**
 * Constantes de autenticação compartilhadas entre o proxy (verificação
 * otimista) e o servidor (verificação completa).
 */

/** Nome do cookie de sessão do painel administrativo. */
export const SESSION_COOKIE = "prc_admin_session";

/** Duração da sessão: 8 horas (um turno de trabalho). Após isso, novo login. */
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/** Após este número de senhas erradas seguidas, a conta é bloqueada temporariamente. */
export const MAX_FAILED_LOGINS = 5;

/** Tempo de bloqueio após exceder as tentativas: 15 minutos. */
export const LOCKOUT_MS = 15 * 60 * 1000;
