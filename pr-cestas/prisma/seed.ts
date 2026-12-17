/**
 * Seed do banco.
 * - Sempre: cria as configurações da loja e o administrador inicial (ADMIN_EMAIL/ADMIN_PASSWORD).
 * - Somente com SEED_SAMPLE_DATA="true": cria produtos e uma cesta DE EXEMPLO para testes.
 *   Esses dados NÃO são definitivos: o cadastro real é feito pelo administrador no painel.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL/ADMIN_PASSWORD não definidos — nenhum administrador criado.");
    return;
  }
  if (password.length < 10) throw new Error("ADMIN_PASSWORD deve ter pelo menos 10 caracteres.");
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.log(`Administrador ${email} já existe (senha não alterada).`);
    return;
  }
  await prisma.adminUser.create({
    data: {
      email,
      name: process.env.ADMIN_NAME?.trim() || "Administrador",
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  console.log(`Administrador ${email} criado.`);
}

const SAMPLE_PRODUCTS = [
  { key: "arroz", name: "Arroz tipo 1 (5 kg)", unit: "pacote", price: "27.90", icon: "🍚", category: "Mercearia" },
  { key: "feijao", name: "Feijão carioca (1 kg)", unit: "pacote", price: "8.49", icon: "🫘", category: "Mercearia" },
  { key: "acucar", name: "Açúcar refinado (1 kg)", unit: "pacote", price: "4.99", icon: "🧂", category: "Mercearia" },
  { key: "oleo", name: "Óleo de soja (900 ml)", unit: "unidade", price: "7.29", icon: "🫗", category: "Mercearia" },
  { key: "macarrao", name: "Macarrão espaguete (500 g)", unit: "pacote", price: "4.59", icon: "🍝", category: "Mercearia" },
  { key: "cafe", name: "Café torrado e moído (500 g)", unit: "pacote", price: "18.90", icon: "☕", category: "Mercearia" },
  { key: "achocolatado", name: "Achocolatado em pó (400 g)", unit: "unidade", price: "8.90", icon: "🍫", category: "Mercearia", addition: true },
  { key: "leite", name: "Leite integral (1 L)", unit: "caixa", price: "5.49", icon: "🥛", category: "Laticínios", addition: true },
  { key: "farinha", name: "Farinha de trigo (1 kg)", unit: "pacote", price: "5.29", icon: "🌾", category: "Mercearia", addition: true },
  { key: "sal", name: "Sal refinado (1 kg)", unit: "pacote", price: "2.79", icon: "🧂", category: "Mercearia", addition: true },
  { key: "molho", name: "Molho de tomate (340 g)", unit: "unidade", price: "2.99", icon: "🍅", category: "Mercearia", addition: true },
  { key: "banana", name: "Banana prata", unit: "kg", price: "6.99", icon: "🍌", category: "Hortifrúti", addition: true },
];

async function seedSampleData() {
  const existing = await prisma.basket.findUnique({ where: { slug: "exemplo-cesta-basica-grande" } });
  if (existing) {
    console.log("Dados de exemplo já existem.");
    return;
  }
  const ids: Record<string, string> = {};
  for (const p of SAMPLE_PRODUCTS) {
    const created = await prisma.product.create({
      data: {
        name: p.name,
        unit: p.unit,
        price: p.price,
        icon: p.icon,
        category: p.category,
        allowAsAddition: Boolean(p.addition),
        description: "Produto de exemplo para testes.",
      },
    });
    ids[p.key] = created.id;
  }
  const basket = await prisma.basket.create({
    data: {
      name: "Cesta Básica Grande (EXEMPLO)",
      slug: "exemplo-cesta-basica-grande",
      description: "Cesta de exemplo para testes do sistema. Substitua pelos produtos e preços reais no painel.",
      originalPrice: "149.90",
      customizationMode: "REMOVAL_DISCOUNT",
      removalDiscountPercent: 100,
      maxDiscount: "40.00",
      allowExtraProducts: true,
      maxTotalUnits: 20,
      items: {
        create: [
          { productId: ids.arroz, quantity: 2, maxQuantity: 4, sortOrder: 1 },
          { productId: ids.feijao, quantity: 2, maxQuantity: 5, sortOrder: 2 },
          { productId: ids.acucar, quantity: 1, sortOrder: 3 },
          { productId: ids.oleo, quantity: 2, minQuantity: 1, sortOrder: 4 },
          { productId: ids.macarrao, quantity: 3, sortOrder: 5 },
          { productId: ids.cafe, quantity: 1, sortOrder: 6 },
        ],
      },
    },
  });
  await prisma.substitutionRule.createMany({
    data: [
      { fromProductId: ids.cafe, toProductId: ids.achocolatado, fromQuantity: 1, toQuantity: 2 },
      { fromProductId: ids.cafe, toProductId: ids.leite, fromQuantity: 1, toQuantity: 3 },
      { fromProductId: ids.acucar, toProductId: ids.sal, fromQuantity: 1, toQuantity: 1 },
      { fromProductId: ids.acucar, toProductId: ids.farinha, fromQuantity: 1, toQuantity: 1, extraCharge: "0.30" },
      { fromProductId: ids.macarrao, toProductId: ids.molho, fromQuantity: 1, toQuantity: 1 },
      { fromProductId: ids.oleo, toProductId: ids.farinha, fromQuantity: 1, toQuantity: 1 },
    ],
  });
  const token = randomBytes(16).toString("base64url");
  await prisma.shareLink.create({ data: { token, basketId: basket.id, label: "Link geral (exemplo)" } });
  console.log("Dados de exemplo criados.");
  console.log(`Link de teste: ${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/c/${token}`);
}

async function main() {
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, whatsappNumber: (process.env.STORE_WHATSAPP ?? "").replace(/\D/g, "") },
  });
  await seedAdmin();
  if (process.env.SEED_SAMPLE_DATA === "true") await seedSampleData();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
