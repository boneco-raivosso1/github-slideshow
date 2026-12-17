/**
 * Teste ponta a ponta (navegador real) do fluxo completo:
 * painel administrativo -> link -> personalização do cliente -> WhatsApp,
 * além de verificações de segurança da API e das rotas protegidas.
 *
 * Pré-requisitos: servidor rodando (npm run dev ou npm start), banco com o
 * seed de exemplo (SEED_SAMPLE_DATA=true) e o Playwright instalado.
 * Uso: BASE_URL=http://localhost:3000 npm run test:e2e
 */
import "dotenv/config";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import pg from "pg";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const stamp = Date.now().toString(36).toUpperCase();
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

let passed = 0;
async function step(name, fn) {
  process.stdout.write(`• ${name} ... `);
  await fn();
  passed++;
  console.log("ok");
}

async function postCustomization(body) {
  const res = await fetch(`${BASE}/api/customizations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.0.${Math.floor(Math.random() * 250)}.1` },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

/** Garante que a página não tem rolagem horizontal (layout quebrado no celular). */
async function assertNoHorizontalOverflow(page, where) {
  const [scrollWidth, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(scrollWidth <= width, `${where}: conteúdo mais largo que a tela (${scrollWidth}px > ${width}px)`);
}

/** Remove os dados criados pelo teste (inclusive de execuções anteriores interrompidas). */
async function cleanup() {
  const baskets = `select id from "Basket" where name like 'Cesta E2E %'`;
  await db.query(`delete from "BasketCustomization" where "basketId" in (${baskets})`);
  await db.query(`delete from "BasketCustomization" where "customerId" in (select id from "Customer" where name = 'Cliente API')`);
  await db.query(`delete from "ShareLink" where token like 'e2e%'`);
  await db.query(`delete from "Basket" where name like 'Cesta E2E %'`);
  await db.query(`delete from "Product" where name like 'Produto E2E %'`);
  await db.query(`delete from "Customer" c where not exists (select 1 from "BasketCustomization" b where b."customerId" = c.id)`);
}

async function main() {
  await db.connect();
  await cleanup();
  const browser = await chromium.launch();
  const admin = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  admin.on("pageerror", (e) => console.log("  [erro na página admin]", e.message));

  const productName = `Produto E2E ${stamp}`;
  const basketName = `Cesta E2E ${stamp}`;
  let basketId;
  let linkUrl;

  await step("rota administrativa sem sessão redireciona para o login", async () => {
    const res = await fetch(`${BASE}/admin/produtos`, { redirect: "manual" });
    assert.equal(res.status, 307);
    assert.match(res.headers.get("location"), /\/admin\/login$/);
  });

  await step("cookie de sessão forjado é rejeitado", async () => {
    const ctx = await browser.newContext();
    await ctx.addCookies([{ name: "prc_admin_session", value: "token-falso-qualquer", url: BASE }]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/admin/cestas`);
    assert.match(p.url(), /\/admin\/login$/);
    await ctx.close();
  });

  await step("login com senha errada mostra erro genérico", async () => {
    await admin.goto(`${BASE}/admin/login`);
    await admin.getByLabel("E-mail").fill(EMAIL);
    await admin.getByLabel("Senha").fill("senha-errada-xyz");
    await admin.getByRole("button", { name: "Entrar" }).click();
    await admin.getByText("E-mail ou senha inválidos.").waitFor();
  });

  await step("login correto abre o painel", async () => {
    await admin.getByLabel("Senha").fill(PASSWORD);
    await admin.getByRole("button", { name: "Entrar" }).click();
    await admin.waitForURL(`${BASE}/admin`);
    await admin.getByRole("heading", { name: "Painel" }).waitFor();
    // Zera o contador de falhas gerado pelo teste anterior não é necessário: login correto já zera.
  });

  await step("cadastra produto", async () => {
    await admin.goto(`${BASE}/admin/produtos/novo`);
    await admin.getByLabel("Nome do produto *").fill(productName);
    await admin.getByLabel("Preço unitário (R$) *").fill("10,00");
    await admin.getByLabel("Unidade de medida *").fill("pacote");
    await admin.getByLabel("Ícone (emoji)").fill("🥕");
    await admin.getByRole("button", { name: "Cadastrar produto" }).click();
    await admin.getByText("Produto cadastrado com sucesso.").waitFor();
  });

  await step("rejeita preço inválido no cadastro de produto", async () => {
    await admin.goto(`${BASE}/admin/produtos/novo`);
    await admin.getByLabel("Nome do produto *").fill("Produto inválido");
    await admin.getByLabel("Preço unitário (R$) *").fill("abc");
    await admin.getByRole("button", { name: "Cadastrar produto" }).click();
    await admin.getByText(/Valor inválido para o preço/).waitFor();
  });

  await step("cria cesta com regras (retirada com desconto)", async () => {
    await admin.goto(`${BASE}/admin/cestas/nova`);
    await admin.getByLabel("Nome *").fill(basketName);
    await admin.getByLabel("Preço da cesta (R$) *").fill("100,00");
    await admin.getByLabel("Modalidade *").selectOption("REMOVAL_DISCOUNT");
    await admin.getByRole("button", { name: "Criar cesta" }).click();
    await admin.waitForURL(/\/admin\/cestas\/[a-z0-9]+\?criada=1/);
    basketId = admin.url().split("/admin/cestas/")[1].split("?")[0];
  });

  async function addItem(label, quantity, extra = {}) {
    const form = admin.locator("form", { has: admin.getByRole("button", { name: "Adicionar à cesta" }) });
    await form.getByRole("combobox", { name: /^Produto/ }).selectOption({ label });
    await form.getByLabel("Quantidade").fill(String(quantity));
    if (extra.max) await form.getByLabel("Máximo (opcional)").fill(String(extra.max));
    await form.getByRole("button", { name: "Adicionar à cesta" }).click();
    await admin.getByText("Produto adicionado à cesta.").waitFor();
    await admin.reload();
  }

  await step("adiciona produtos à cesta", async () => {
    await addItem("Arroz tipo 1 (5 kg) (pacote)", 2, { max: 3 });
    await addItem("Café torrado e moído (500 g) (pacote)", 1);
    await addItem(`${productName} (pacote)`, 2);
    const { rows } = await db.query('select count(*)::int as n from "BasketItem" where "basketId" = $1', [basketId]);
    assert.equal(rows[0].n, 3);
  });

  await step("cadastra troca específica da cesta com taxa", async () => {
    await admin.goto(`${BASE}/admin/substituicoes`);
    await admin.getByLabel("Produto original *").selectOption({ label: "Café torrado e moído (500 g)" });
    await admin.getByLabel("Pode ser trocado por *").selectOption({ label: "Achocolatado em pó (400 g)" });
    await admin.getByLabel("Vale para").selectOption({ label: `Só: ${basketName}` });
    await admin.getByLabel("Quantidade do original").fill("1");
    await admin.getByLabel("Quantidade do substituto").fill("2");
    await admin.getByLabel("Taxa de troca por unidade (R$)").fill("0,50");
    await admin.getByRole("button", { name: "Adicionar troca" }).click();
    await admin.getByText("Troca cadastrada.").waitFor();
  });

  await step("gera link de uso único para um cliente", async () => {
    await admin.goto(`${BASE}/admin/links?cesta=${basketId}`);
    await admin.getByLabel("Nome do cliente").fill("Maria Teste");
    await admin.getByLabel("Telefone do cliente").fill("(41) 98888-7777");
    await admin.getByLabel("Limite de usos").fill("1");
    await admin.getByRole("button", { name: "Gerar link" }).click();
    await admin.getByText("Link criado! Copie e envie pelo WhatsApp.").waitFor();
    const { rows } = await db.query(
      'select token from "ShareLink" where "basketId" = $1 order by "createdAt" desc limit 1',
      [basketId],
    );
    linkUrl = `${BASE}/c/${rows[0].token}`;
    await admin.getByText(linkUrl).waitFor();
  });

  const phoneCtx = await browser.newContext({ ...devices["iPhone 13"] });
  const customer = await phoneCtx.newPage();
  customer.on("pageerror", (e) => console.log("  [erro na página do cliente]", e.message));
  if (process.env.E2E_DEBUG) {
    customer.on("request", (r) => r.url().includes("/whatsapp") && console.log("  [req]", r.url(), r.postData()));
    customer.on("response", async (r) => r.url().includes("/whatsapp") && console.log("  [res]", r.status(), await r.text().catch(() => "")));
  }
  let waHref;

  await step("cliente personaliza: retira, aumenta e substitui", async () => {
    // Aguarda o carregamento completo (hidratação) antes de interagir.
    await customer.goto(linkUrl, { waitUntil: "networkidle" });
    await customer.getByRole("heading", { name: basketName }).waitFor();
    await customer.getByText("R$ 100,00").first().waitFor();
    await customer.getByRole("button", { name: `Retirar ${productName}` }).click();
    await customer.getByRole("button", { name: "Aumentar Arroz tipo 1 (5 kg)" }).click();
    // Máximo configurado = 3: o botão "+" fica desabilitado.
    await customer.locator('button[aria-label="Aumentar Arroz tipo 1 (5 kg)"]:disabled').waitFor();
    await customer.locator("article", { hasText: "Café torrado" }).getByRole("button", { name: /Trocar/ }).click();
    await customer.getByRole("dialog").getByRole("button", { name: /Achocolatado/ }).click();
    await customer.getByText("⇄ Trocado").waitFor();
    // Valor: -20,00 (retirada) +27,90 (arroz) -1,10 (troca) = +6,80; taxa 2 x 0,50 = 1,00 -> R$ 107,80
    await customer.getByText("R$ 107,80").first().waitFor();
    await assertNoHorizontalOverflow(customer, "montar");
  });

  await step("resumo mostra retirados, adicionados e substituídos", async () => {
    await customer.getByRole("button", { name: "Revisar →" }).click();
    await customer.getByRole("heading", { name: "Confira sua cesta" }).waitFor();
    for (const t of ["✕ Produtos retirados", "＋ Produtos adicionados", "⇄ Produtos substituídos", "📦 Quantidade final"]) {
      await customer.getByRole("heading", { name: t }).waitFor();
    }
    assert.equal(await customer.getByLabel("Seu nome *").inputValue(), "Maria Teste");
    await customer.getByText("A loja já tem seu número").waitFor();
    await assertNoHorizontalOverflow(customer, "revisar");
  });

  await step("exige confirmação antes de finalizar", async () => {
    await customer.getByRole("button", { name: "Confirmar personalização" }).click();
    await customer.getByText("Marque a confirmação para continuar.").waitFor();
  });

  await step("finaliza e gera link oficial do WhatsApp sem afirmar recebimento", async () => {
    await customer.getByText("Confirmo que as alterações da minha cesta estão corretas.").click();
    await customer.getByRole("button", { name: "Confirmar personalização" }).click();
    const button = customer.getByRole("link", { name: /Enviar minha cesta pelo WhatsApp/i });
    await button.waitFor();
    waHref = await button.getAttribute("href");
    assert.match(waHref, /^https:\/\/wa\.me\/55\d{10,11}\?text=/);
    const message = decodeURIComponent(waHref.split("?text=")[1]);
    assert.match(message, /^Olá! Gostaria de confirmar a personalização da minha cesta básica\./);
    assert.match(message, new RegExp(`Cesta: ${basketName}`));
    assert.match(message, /- Arroz tipo 1 \(5 kg\): 3 pacotes\./);
    assert.match(message, /- Achocolatado em pó \(400 g\): 2 unidades\./);
    assert.match(message, new RegExp(`- ${productName} retirado\\.`));
    assert.match(message, /- Café torrado e moído \(500 g\) substituído por Achocolatado em pó \(400 g\) \(2 unidades\)\./);
    assert.match(message, /Valor original: R\$ 100,00/);
    assert.match(message, /Valor final: R\$ 107,80/);
    assert.match(message, /Telefone: \(41\) 98888-7777/);
    assert.match(message, /Aguardo confirmação!$/);
    const body = await customer.locator("main").innerText();
    assert.doesNotMatch(body, /pedido (foi )?recebido/i);
    await customer.getByText("a loja só recebe o pedido quando você enviar a mensagem").waitFor();
    await assertNoHorizontalOverflow(customer, "enviar");
  });

  await step("personalização registrada com valores calculados no servidor", async () => {
    const { rows } = await db.query(
      `select c."finalPrice"::text, c."difference"::text, c."substitutionFees"::text, c.status, c.id,
              (select count(*)::int from "CustomizationItem" i where i."customizationId" = c.id) as items
         from "BasketCustomization" c where c."basketId" = $1`,
      [basketId],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].finalPrice, "107.80");
    assert.equal(rows[0].difference, "7.80");
    assert.equal(rows[0].substitutionFees, "1.00");
    assert.equal(rows[0].items, 3);
    assert.equal(rows[0].status, "CONFIRMED");
  });

  await step("botão do WhatsApp registra a abertura (informativo)", async () => {
    await customer.context().route("https://wa.me/**", (route) => route.fulfill({ status: 200, body: "ok" }));
    await customer.getByRole("link", { name: /Enviar minha cesta pelo WhatsApp/i }).click();
    await customer.getByText("Abrimos o WhatsApp com a mensagem pronta.").waitFor();
    let status;
    for (let i = 0; i < 20 && status !== "WHATSAPP_OPENED"; i++) {
      await customer.waitForTimeout(250);
      const { rows } = await db.query('select status from "BasketCustomization" where "basketId" = $1', [basketId]);
      status = rows[0].status;
    }
    assert.equal(status, "WHATSAPP_OPENED");
  });

  await step("link de uso único: recarregar mantém o botão de envio no mesmo aparelho", async () => {
    await customer.reload();
    await customer.getByRole("link", { name: /Enviar minha cesta pelo WhatsApp/i }).waitFor();
  });

  await step("link de uso único bloqueia nova personalização em outro aparelho", async () => {
    const other = await browser.newPage();
    await other.goto(linkUrl);
    await other.getByText("Este link já foi utilizado.").waitFor();
    await other.close();
  });

  // ---- Segurança da API ----
  const { rows: sample } = await db.query(
    `select l.token, b.id as basket from "ShareLink" l join "Basket" b on b.id = l."basketId"
      where b.slug = 'exemplo-cesta-basica-grande' and l.active order by l."createdAt" limit 1`,
  );
  assert.ok(sample[0], "seed de exemplo necessário (SEED_SAMPLE_DATA=true)");
  const sampleToken = sample[0].token;
  const { rows: sampleItems } = await db.query(
    'select i.id, i.quantity from "BasketItem" i where i."basketId" = $1',
    [sample[0].basket],
  );
  const baseSelection = { lines: sampleItems.map((i) => ({ basketItemId: i.id, quantity: i.quantity })), extras: [] };
  const baseBody = { token: sampleToken, customerName: "Cliente API", customerPhone: "41999990000", confirmed: true };

  await step("API rejeita token inexistente", async () => {
    const r = await postCustomization({ ...baseBody, token: "tokeninexistente123", selection: baseSelection });
    assert.equal(r.status, 410);
  });

  await step("API rejeita quantidades fora das regras", async () => {
    const selection = structuredClone(baseSelection);
    selection.lines[0].quantity = 99;
    const r = await postCustomization({ ...baseBody, selection });
    assert.equal(r.status, 422);
    assert.ok(r.json.errors.length > 0);
  });

  await step("API rejeita item de outra cesta e troca não cadastrada", async () => {
    const foreign = await postCustomization({
      ...baseBody,
      selection: { ...baseSelection, lines: [...baseSelection.lines, { basketItemId: "itemdeoutracesta", quantity: 1 }] },
    });
    assert.equal(foreign.status, 422);
    const selection = structuredClone(baseSelection);
    const { rows } = await db.query(`select id from "Product" where name like 'Banana%' limit 1`);
    selection.lines[0].replacementProductId = rows[0].id;
    const r = await postCustomization({ ...baseBody, selection });
    assert.equal(r.status, 422);
  });

  await step("API ignora preço enviado pelo navegador", async () => {
    const r = await postCustomization({ ...baseBody, selection: baseSelection, finalPrice: 0.01, totals: { finalPriceCents: 1 } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const { rows } = await db.query('select "finalPrice"::text, "originalPrice"::text from "BasketCustomization" where id = $1', [r.json.id]);
    assert.equal(rows[0].finalPrice, rows[0].originalPrice);
    assert.notEqual(rows[0].finalPrice, "0.01");
  });

  await step("API exige nome e confirmação", async () => {
    const r = await postCustomization({ ...baseBody, customerName: "", confirmed: false, selection: baseSelection });
    assert.equal(r.status, 400);
  });

  await step("link desativado no painel bloqueia a página e a API", async () => {
    const { rows } = await db.query('select id, token from "ShareLink" where "basketId" = $1', [sample[0].basket]);
    const tmpToken = `e2e${stamp.toLowerCase()}tmp0000`;
    await db.query(
      `insert into "ShareLink"(id, token, "basketId", label, active, "useCount", "createdAt") values ($1, $2, $3, 'E2E temporário', true, 0, now())`,
      [`e2elink${stamp.toLowerCase()}`, tmpToken, sample[0].basket],
    );
    void rows;
    await admin.goto(`${BASE}/admin/links?cesta=${sample[0].basket}`);
    const card = admin.locator("li", { hasText: "E2E temporário" });
    await card.getByRole("button", { name: "Desativar" }).click();
    await card.getByText("Desativado").waitFor();
    const page = await browser.newPage();
    await page.goto(`${BASE}/c/${tmpToken}`);
    await page.getByText("Este link foi desativado pela loja.").waitFor();
    await page.close();
    const r = await postCustomization({ ...baseBody, token: tmpToken, selection: baseSelection });
    assert.equal(r.status, 410);
  });

  await step("detalhe da personalização no painel", async () => {
    const { rows } = await db.query('select id, code from "BasketCustomization" where "basketId" = $1', [basketId]);
    await admin.goto(`${BASE}/admin/personalizacoes/${rows[0].id}`);
    await admin.getByRole("heading", { name: `Pedido ${rows[0].code}` }).waitFor();
    await admin.getByRole("button", { name: "Marcar aprovada" }).click();
    await admin.getByText("Aprovada", { exact: true }).waitFor();
  });

  await step("logout encerra a sessão", async () => {
    await admin.goto(`${BASE}/admin`);
    await admin.getByRole("button", { name: "Sair" }).click();
    await admin.waitForURL(`${BASE}/admin/login`);
    await admin.goto(`${BASE}/admin/produtos`);
    assert.match(admin.url(), /\/admin\/login$/);
  });

  await cleanup();
  await browser.close();
  await db.end();
  console.log(`\n${passed} verificações ponta a ponta passaram.`);
}

main().catch(async (e) => {
  console.error("\nFALHOU:", e);
  await db.end().catch(() => {});
  process.exit(1);
});
