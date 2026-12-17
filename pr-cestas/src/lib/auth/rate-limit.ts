/**
 * Limitador de requisições em memória (janela fixa).
 *
 * Uso: frear força bruta no login e abusos na API pública. Por estar em
 * memória, vale por instância do servidor — suficiente para um servidor
 * único. Em ambientes com várias instâncias, o bloqueio por conta no banco
 * (ver login.ts) continua garantindo a proteção principal do login.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  // Limpeza simples para não crescer indefinidamente.
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/** IP do cliente a partir dos cabeçalhos do proxy reverso (melhor esforço). */
export function clientIpFromHeaders(h: Headers): string {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "desconhecido";
}
