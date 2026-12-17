import { prisma } from "@/lib/db";

/** Serve imagens de produtos armazenadas no banco. IDs são imutáveis, então o cache pode ser longo. */
export async function GET(_request: Request, ctx: RouteContext<"/api/images/[id]">) {
  const { id } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new Response("Não encontrado", { status: 404 });
  const image = await prisma.productImage.findUnique({ where: { id } });
  if (!image) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(image.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
