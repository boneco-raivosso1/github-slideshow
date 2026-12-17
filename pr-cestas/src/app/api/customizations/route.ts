import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit, clientIpFromHeaders } from "@/lib/auth/rate-limit";
import { createCustomization } from "@/lib/services/customizations";
import { customizationRequestSchema } from "@/lib/validation/customization";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

/**
 * Registra uma personalização confirmada pelo cliente.
 * O corpo traz apenas a seleção (itens e quantidades) e os dados do cliente;
 * preços e regras são sempre lidos do banco e recalculados no servidor.
 */
export async function POST(request: NextRequest) {
  const ip = clientIpFromHeaders(request.headers);
  if (!checkRateLimit(`customization:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, errors: ["Muitas tentativas. Aguarde alguns minutos e tente novamente."] },
      { status: 429 },
    );
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, errors: ["Requisição muito grande."] }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, errors: ["Dados inválidos."] }, { status: 400 });
  }

  const parsed = customizationRequestSchema.safeParse(json);
  if (!parsed.success) {
    const errors = [...new Set(parsed.error.issues.map((i) => (i.path[0] === "selection" ? "Seleção de produtos inválida." : i.message)))];
    return NextResponse.json({ ok: false, errors }, { status: 400 });
  }

  try {
    const result = await createCustomization(parsed.data, { userAgent: request.headers.get("user-agent") });
    if (!result.ok) {
      return NextResponse.json({ ok: false, errors: result.errors }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      id: result.id,
      code: result.code,
      whatsappUrl: result.whatsappUrl,
      message: result.message,
      totals: result.result.totals,
      changes: result.result.changes,
      finalProducts: result.result.finalProducts,
    });
  } catch (error) {
    console.error("[api/customizations] erro ao registrar personalização", error);
    return NextResponse.json(
      { ok: false, errors: ["Não foi possível registrar agora. Tente novamente em instantes."] },
      { status: 500 },
    );
  }
}
