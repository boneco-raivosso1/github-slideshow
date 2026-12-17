import { describe, expect, it } from "vitest";
import { centsToDecimalString, formatBRL, formatSignedBRL, parseMoneyInput, toCents } from "@/lib/money";
import { formatPhone, normalizeBrazilPhone } from "@/lib/phone";
import { formatQuantity, pluralizeUnit } from "@/lib/units";
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { evaluateCustomization, defaultSelection } from "@/lib/pricing/engine";
import { generateCustomizationCode, generateShareToken, hashToken } from "@/lib/auth/tokens";
import { validatePasswordPolicy, hashPassword, verifyPassword } from "@/lib/auth/password";
import { makeContext } from "./fixtures";

describe("dinheiro", () => {
  it("converte decimais sem erro de ponto flutuante", () => {
    expect(toCents("0.10")).toBe(10);
    expect(toCents("19.99")).toBe(1999);
    expect(toCents("149.9")).toBe(14990);
    expect(toCents("-3.50")).toBe(-350);
    expect(centsToDecimalString(14990)).toBe("149.90");
    expect(centsToDecimalString(-5)).toBe("-0.05");
  });
  it("lê valores digitados em formato brasileiro", () => {
    expect(parseMoneyInput("R$ 1.234,56")).toBe(123456);
    expect(parseMoneyInput("12,5")).toBe(1250);
    expect(parseMoneyInput("12.50")).toBe(1250);
    expect(parseMoneyInput("1.000")).toBe(100000);
    expect(parseMoneyInput("abc")).toBeNull();
    expect(parseMoneyInput("-5")).toBeNull();
  });
  it("formata em reais", () => {
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatSignedBRL(-500)).toBe("- R$ 5,00");
  });
});

describe("telefone", () => {
  it("normaliza números brasileiros", () => {
    expect(normalizeBrazilPhone("(41) 99999-8888")).toBe("5541999998888");
    expect(normalizeBrazilPhone("+55 41 3333-4444")).toBe("554133334444");
    expect(normalizeBrazilPhone("123")).toBeNull();
    expect(normalizeBrazilPhone("+1 202 555 0100")).toBeNull();
    expect(formatPhone("5541999998888")).toBe("(41) 99999-8888");
  });
});

describe("unidades", () => {
  it("pluraliza", () => {
    expect(pluralizeUnit("pacote", 2)).toBe("pacotes");
    expect(pluralizeUnit("unidade", 1)).toBe("unidade");
    expect(pluralizeUnit("kg", 3)).toBe("kg");
    expect(pluralizeUnit("feijão", 2)).toBe("feijões");
    expect(pluralizeUnit("pão", 2)).toBe("pães");
    expect(formatQuantity(3, "lata")).toBe("3 latas");
  });
});

describe("mensagem do WhatsApp", () => {
  it("segue o modelo da empresa e é codificada no link", () => {
    const ctx = makeContext({ mode: "REMOVAL_DISCOUNT" });
    const sel = defaultSelection(ctx);
    sel.lines[2]!.quantity = 0;
    sel.lines[5] = { basketItemId: "i6", quantity: 1, replacementProductId: "achocolatado" };
    const result = evaluateCustomization(ctx, sel);
    const msg = buildWhatsAppMessage({
      code: "PR-ABC123", basketName: "Cesta Básica Grande", kitType: "CESTA_BASICA",
      customerName: "Maria", customerPhone: "5541999998888", notes: null, result,
    });
    expect(msg).toContain("Olá! Gostaria de confirmar a personalização da minha cesta básica.");
    expect(msg).toContain("Cesta: Cesta Básica Grande");
    expect(msg).toContain("- Arroz: 2 pacotes.");
    expect(msg).toContain("- Achocolatado: 1 unidade.");
    expect(msg).toContain("- Açúcar retirado.");
    expect(msg).toContain("- Café substituído por Achocolatado (1 unidade).");
    expect(msg).toContain("Valor original: R$ 150,00");
    expect(msg).toContain("Valor final: R$ 136,00");
    expect(msg.trim().endsWith("Aguardo confirmação!")).toBe(true);
    const url = buildWhatsAppUrl("55 41 99999-0000", msg);
    expect(url.startsWith("https://wa.me/5541999990000?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1]!)).toBe(msg);
  });
});

describe("autenticação", () => {
  it("gera tokens aleatórios e hash determinístico", () => {
    const a = generateShareToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a).not.toBe(generateShareToken());
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe("abc");
    expect(generateCustomizationCode()).toMatch(/^PR-[2-9A-Z]{6}$/);
  });
  it("aplica política e verifica senhas", async () => {
    expect(validatePasswordPolicy("curta")).not.toBeNull();
    expect(validatePasswordPolicy("uma senha longa")).toBeNull();
    const hash = await hashPassword("senha-correta-1");
    expect(await verifyPassword("senha-correta-1", hash)).toBe(true);
    expect(await verifyPassword("senha-errada-1", hash)).toBe(false);
  });
});
