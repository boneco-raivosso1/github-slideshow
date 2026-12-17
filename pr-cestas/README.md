# Personalizador de Cestas — PR Frutas e Verduras

Aplicação web, pensada primeiro para o celular, em que o cliente recebe um link pelo WhatsApp, personaliza a cesta básica (aumenta, diminui, retira e troca produtos) e envia o resumo para o WhatsApp da loja. O painel administrativo gerencia produtos, cestas, regras comerciais, trocas, links e pedidos.

- **Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL · Prisma 7 · Zod
- **Preços:** calculados sempre no servidor, em centavos inteiros, a partir do banco (`Decimal(10,2)`). Nenhum valor enviado pelo navegador é usado.

---

## 1. Como funciona

### Para o cliente (`/c/{token}`)
1. **Montar:** vê a cesta (nome, descrição, valor, produtos e quantidades originais) e usa os botões **+ / −**, **Retirar** e **Trocar**. Pode acrescentar produtos extras, se a cesta permitir. A barra inferior mostra o valor e o saldo em tempo real, e as regras violadas aparecem na hora.
2. **Revisar:** produtos originais, retirados, adicionados, substituídos, quantidade final, valor original, diferença e valor final. Informa nome, telefone (opcional quando o link já tem o telefone do cliente) e observações, e confirma que as alterações estão corretas.
3. **Enviar:** botão **ENVIAR MINHA CESTA PELO WHATSAPP** (`wa.me` com a mensagem codificada). A página deixa claro que a loja **só recebe o pedido quando o cliente envia a mensagem**.

O rascunho fica salvo no navegador: se o cliente recarregar a página, não perde o que fez.

### Modalidades de personalização (configuráveis por cesta)
| Modalidade | Preço final | Regra principal |
|---|---|---|
| **Troca por valor equivalente** | Igual ao da cesta (+ taxas de troca) | O valor de referência dos itens finais não pode ultrapassar o dos itens originais + tolerância. Retiradas não dão desconto. Só vale troca cadastrada. |
| **Retirada com desconto** | Original − desconto + acréscimos + taxas | Retirar ou diminuir gera desconto (percentual configurável, com teto e preço mínimo opcionais). Produtos a mais são cobrados pelo preço unitário. Só vale troca cadastrada. |
| **Troca livre com preço fixo** | Igual ao da cesta (+ taxas de troca) | Pode trocar por qualquer produto ativo. As regras cadastradas ajustam a equivalência e as taxas. Tolerância de valor opcional. |

Também configuráveis em cada cesta: permitir retirar, aumentar, trocar e adicionar extras; mínimo e máximo de itens no total. Em cada item: quantidade original, mínima (0 = pode retirar), máxima e se pode ser trocado. Em cada produto: limite por pedido. Em cada troca: equivalência (ex.: 1 café = 2 achocolatados), taxa por unidade e se vale para todas as cestas ou só para uma.

### Painel administrativo (`/admin`)
- **Início:** números da semana e últimas personalizações, com aviso se o WhatsApp não estiver configurado.
- **Pedidos:** lista com busca (código, nome, telefone) e filtro por situação. O detalhe mostra itens, alterações, valores, a mensagem gerada, um atalho para conversar com o cliente e as ações *aprovar* e *cancelar*.
- **Cestas:** criar, editar, duplicar, ativar e desativar; composição e regras comerciais.
- **Produtos:** cadastro com preço, unidade, categoria, ícone, imagem (upload JPG/PNG/WEBP de até 2 MB ou URL https), ativo/inativo, “pode ser adicionado como extra” e quais produtos podem substituí-lo.
- **Trocas:** todas as regras de substituição.
- **Links:** link geral por cesta ou link de um cliente (nome e telefone), com expiração, limite de usos (1 = uso único), copiar, enviar pelo WhatsApp e desativar.
- **Ajustes:** nome da loja, número do WhatsApp, aviso no rodapé, troca de senha e outros administradores.

---

## 2. Instalação (desenvolvimento)

Requisitos: **Node.js 20.19+ (recomendado 22)** e **PostgreSQL 14+**.

```bash
cd pr-cestas
npm install                 # também gera o Prisma Client (postinstall)
cp .env.example .env        # edite os valores (ver seção 3)
npm run db:migrate          # cria as tabelas
npm run db:seed             # cria o admin inicial (e dados de exemplo se SEED_SAMPLE_DATA="true")
npm run dev                 # http://localhost:3000
```

Banco local rápido com Docker:
```bash
docker run -d --name prcestas-db -e POSTGRES_USER=prcestas -e POSTGRES_PASSWORD=prcestas \
  -e POSTGRES_DB=prcestas -p 5432:5432 postgres:16
```

Com `SEED_SAMPLE_DATA="true"`, o seed cria produtos e a cesta **“Cesta Básica Grande (EXEMPLO)”** e mostra no terminal um link de teste. **Esses dados são fictícios e servem apenas para testes**: o cadastro real (produtos, preços e cestas) é feito pelo administrador no painel. Em produção, deixe `SEED_SAMPLE_DATA="false"`.

---

## 3. Configuração (variáveis de ambiente)

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão PostgreSQL. |
| `APP_URL` | Sim em produção | Endereço público (ex.: `https://cestas.prfrutas.com.br`), usado nos links enviados aos clientes. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Para o seed | Administrador inicial. A senha precisa ter pelo menos 10 caracteres. Depois do primeiro acesso, troque a senha pelo painel e apague a variável. |
| `STORE_WHATSAPP` | Não | Número inicial da loja (DDI + DDD + número). O valor que vale é o que está em **Ajustes** no painel. |
| `SEED_SAMPLE_DATA` | Não | `"true"` cria os dados de exemplo. |

Nunca publique o arquivo `.env`: ele já está no `.gitignore`.

**Depois do primeiro login, configure:**
1. **Ajustes:** número de WhatsApp da loja. Sem ele, o cliente não consegue finalizar.
2. **Produtos:** cadastro real, com preços atualizados.
3. **Cestas:** composição, preço e modalidade.
4. **Trocas:** quais produtos podem substituir quais.
5. **Links:** gere e envie aos clientes.

Para criar ou redefinir um administrador pela linha de comando (isso também desbloqueia a conta e encerra as sessões abertas):
```bash
npm run admin:create -- email@loja.com.br "Nome" "senha-com-10-ou-mais"
```

---

## 4. Publicação (produção)

### Vercel + PostgreSQL gerenciado (Neon, Supabase, Railway…)
1. Importe o repositório na Vercel e defina **Root Directory = `pr-cestas`**.
2. Cadastre as variáveis `DATABASE_URL` e `APP_URL`, e também `ADMIN_*` para o primeiro seed.
3. Build Command: `npm run vercel-build` (aplica as migrações e faz o build).
4. Rode uma vez, a partir da sua máquina, com a `DATABASE_URL` de produção: `npm run db:seed`.

### Servidor próprio (VPS) ou Docker
```bash
npm ci
npm run db:deploy   # aplica as migrações (não apaga dados)
npm run build
npm start           # porta 3000; use um proxy reverso (Nginx/Caddy) com HTTPS
```

**Checklist de produção:**
- HTTPS obrigatório (o cookie do painel é `Secure` em produção).
- `APP_URL` com o domínio final.
- Backup automático do PostgreSQL.
- O limite de tentativas por IP fica em memória (vale para um servidor). O bloqueio de conta por senhas erradas fica no banco e vale para qualquer número de servidores.

---

## 5. Segurança implementada

- **Autenticação** (`src/lib/auth/`, com comentários explicando cada regra):
  - Senhas com bcrypt (custo 12); política mínima de 10 caracteres.
  - Sessão com token aleatório de 256 bits em cookie `httpOnly`, `sameSite=lax` e `secure`. O banco guarda só o hash SHA-256 do token. A sessão expira em 8 horas.
  - Bloqueio da conta após 5 senhas erradas (15 min), limite de tentativas por IP, mensagens genéricas e tempo de resposta uniforme para e-mails inexistentes.
  - Trocar a senha encerra as outras sessões. Desativar um administrador derruba as sessões dele na hora.
  - `src/proxy.ts` faz uma checagem rápida do cookie. A verificação definitiva (`requireAdmin()`) roda no banco em **todas** as páginas e Server Actions do painel.
- **Regras de negócio no servidor:** o navegador envia apenas os itens e as quantidades escolhidos. O servidor reaplica todas as regras e recalcula os valores com os preços do banco. Seleções inválidas são recusadas.
- **Links:** token aleatório de 128 bits. A validação cobre ativo, expiração, limite de usos (com incremento atômico contra envios simultâneos) e cesta ativa. Links desativados não permitem novas personalizações.
- **Validação:** Zod em todas as entradas, limite de tamanho no corpo da API, limite de requisições por IP e tipo de imagem conferido pelo conteúdo do arquivo.
- **Registro:** cada personalização guarda os itens com o tipo de alteração, os valores, as alterações em texto e a mensagem enviada.
- Cabeçalhos de segurança (`X-Frame-Options`, `nosniff`, etc.); o painel não fica em cache e não é indexado.

---

## 6. Testes

```bash
npm test            # testes unitários: motor de preços, dinheiro, telefone, mensagem, autenticação
npm run lint
npm run typecheck
npm run test:e2e    # ponta a ponta com navegador (Playwright); exige o servidor rodando e o seed de exemplo
```

O teste ponta a ponta percorre o fluxo inteiro: login (senha errada e certa), cadastro de produto, criação de cesta, regra de troca com taxa, link de uso único, personalização no celular (retirar, aumentar, trocar), resumo, envio para o WhatsApp (conferindo a mensagem e os valores no banco), bloqueio do link já usado, tentativas de burlar a API (preço enviado, quantidade fora do limite, troca não cadastrada, link inexistente ou desativado) e logout. Ele precisa do Playwright instalado (`npm i -D playwright && npx playwright install chromium`).

---

## 7. Estrutura

```
pr-cestas/
├─ prisma/                    schema, migrações e seed
├─ scripts/                   create-admin.ts, e2e.mjs
├─ src/
│  ├─ proxy.ts                checagem otimista das rotas /admin
│  ├─ app/
│  │  ├─ c/[token]/           página do cliente
│  │  ├─ api/                 customizations, whatsapp (abertura), images
│  │  └─ admin/               login + (painel)/ cestas, produtos, substituicoes, links, personalizacoes, configuracoes
│  ├─ components/             customizer/ (cliente), admin/, ui/, brand/
│  └─ lib/
│     ├─ pricing/             motor de regras e preços (puro, compartilhado entre cliente e servidor)
│     ├─ auth/                senha, sessão, login, tokens, limite de tentativas
│     ├─ services/            catálogo, links, personalizações, imagens, configurações
│     ├─ validation/          schemas Zod
│     └─ money.ts, phone.ts, units.ts, whatsapp.ts
└─ tests/                     testes unitários (Vitest)
```

**Novos tipos de kit:** o campo `kitType` (cesta básica, carnes, frutas, verduras, hortifrúti, outro) já ajusta os textos da página e da mensagem. Basta criar a cesta com o tipo desejado. Novas modalidades de preço entram em `src/lib/pricing/engine.ts` (`computeTotals`).
