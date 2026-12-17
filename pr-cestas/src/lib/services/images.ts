import "server-only";
import { prisma } from "@/lib/db";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Identifica o tipo real do arquivo pelos primeiros bytes (não confia na extensão nem no navegador). */
function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  )
    return "image/webp";
  return null;
}

/** Salva a imagem enviada e retorna seu id; lança Error com mensagem amigável se for inválida. */
export async function storeUploadedImage(file: File): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("A imagem deve ter no máximo 2 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = sniffImageType(bytes);
  if (!mimeType) throw new Error("Formato de imagem não suportado. Use JPG, PNG ou WEBP.");
  const image = await prisma.productImage.create({ data: { data: bytes, mimeType, size: bytes.byteLength } });
  return image.id;
}

/** Remove imagens que não estão mais ligadas a nenhum produto. */
export async function cleanupOrphanImages() {
  await prisma.productImage.deleteMany({ where: { products: { none: {} } } });
}
