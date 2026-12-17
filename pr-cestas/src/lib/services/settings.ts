import "server-only";
import { prisma } from "@/lib/db";

/** Retorna as configurações da loja, criando a linha padrão se ainda não existir. */
export async function getStoreSettings() {
  const existing = await prisma.storeSettings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, whatsappNumber: (process.env.STORE_WHATSAPP ?? "").replace(/\D/g, "") },
  });
}
