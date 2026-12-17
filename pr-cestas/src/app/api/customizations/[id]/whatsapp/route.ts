import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkRateLimit, clientIpFromHeaders } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(10).max(64) });

/**
 * Marca que o cliente tocou no botão do WhatsApp. É apenas informativo:
 * não significa que a mensagem foi enviada nem recebida pela loja.
 * Exige o token do link para que terceiros não alterem registros alheios.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/customizations/[id]/whatsapp">) {
  const { id } = await ctx.params;
  const ip = clientIpFromHeaders(request.headers);
  if (!checkRateLimit(`wa-open:${ip}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || id.length > 40) return NextResponse.json({ ok: false }, { status: 400 });

  const updated = await prisma.basketCustomization.updateMany({
    where: { id, status: "CONFIRMED", shareLink: { token: parsed.data.token } },
    data: { status: "WHATSAPP_OPENED", whatsappOpenedAt: new Date() },
  });
  return NextResponse.json({ ok: true, updated: updated.count });
}
