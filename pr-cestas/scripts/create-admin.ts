/**
 * Cria ou redefine um administrador pela linha de comando.
 * Uso: npm run admin:create -- email@loja.com.br "Nome" "senha-forte-com-10+"
 * Redefinir a senha também desbloqueia a conta e encerra todas as sessões abertas.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const [emailArg, name, password] = process.argv.slice(2);
  if (!emailArg || !name || !password) {
    console.error('Uso: npm run admin:create -- email@loja.com.br "Nome" "senha-forte"');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("A senha deve ter pelo menos 10 caracteres.");
    process.exit(1);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const email = emailArg.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.adminUser.upsert({
    where: { email },
    update: { name, passwordHash, active: true, failedLoginAttempts: 0, lockedUntil: null },
    create: { email, name, passwordHash },
  });
  await prisma.adminSession.deleteMany({ where: { adminUserId: user.id } });
  console.log(`Administrador ${email} pronto.`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
