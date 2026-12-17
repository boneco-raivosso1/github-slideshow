import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { BasketFields } from "@/components/admin/BasketFields";
import { Card, Checkbox, Field, PageHeader, Select, TextInput } from "@/components/admin/fields";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { ProductThumb } from "@/components/ui/product-thumb";
import { prisma } from "@/lib/db";
import { formatBRL, toCents, toCentsOrNull } from "@/lib/money";
import { productImageSrc } from "@/lib/services/catalog";
import { formatQuantity } from "@/lib/units";
import {
  duplicateBasketAction,
  removeBasketItemAction,
  saveBasketItemAction,
  toggleBasketAction,
  updateBasketAction,
} from "../actions";

export default async function EditBasketPage({ params, searchParams }: PageProps<"/admin/cestas/[id]">) {
  const { id } = await params;
  const { criada } = await searchParams;
  const basket = await prisma.basket.findUnique({
    where: { id },
    include: {
      items: { include: { product: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      shareLinks: { where: { active: true }, orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { shareLinks: true, customizations: true } },
    },
  });
  if (!basket) notFound();

  const inBasket = new Set(basket.items.map((i) => i.productId));
  const available = await prisma.product.findMany({
    where: { active: true, id: { notIn: [...inBasket] } },
    select: { id: true, name: true, unit: true },
    orderBy: { name: "asc" },
  });

  const itemsValue = basket.items.reduce((s, i) => s + (i.product.active ? i.quantity * toCents(i.product.price) : 0), 0);
  const price = toCents(basket.originalPrice);
  const inactiveItems = basket.items.filter((i) => !i.product.active);

  return (
    <div className="space-y-6">
      <PageHeader
        title={basket.name}
        description={`${basket._count.shareLinks} links · ${basket._count.customizations} personalizações`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ActiveBadge active={basket.active} />
            {basket.shareLinks[0] && (
              <Link href={`/c/${basket.shareLinks[0].token}`} target="_blank" className="rounded-xl px-3 py-2 font-bold text-folha-700 hover:bg-folha-50">
                Ver como cliente ↗
              </Link>
            )}
            <form action={toggleBasketAction.bind(null, basket.id)}>
              <button className="rounded-xl px-3 py-2 font-bold text-folha-700 hover:bg-folha-50">{basket.active ? "Desativar" : "Ativar"}</button>
            </form>
            <form action={duplicateBasketAction.bind(null, basket.id)}>
              <button className="rounded-xl px-3 py-2 font-bold text-folha-700 hover:bg-folha-50">Duplicar</button>
            </form>
          </div>
        }
      />
      {criada && <p className="rounded-xl bg-folha-50 p-3 font-semibold text-folha-700">Cesta criada! Agora adicione os produtos abaixo.</p>}

      <Card
        title="Produtos da cesta"
        description={
          <>
            Valor de referência dos itens: <strong>{formatBRL(itemsValue)}</strong> · Preço da cesta: <strong>{formatBRL(price)}</strong>
          </>
        }
        actions={
          <Link href={`/admin/links?cesta=${basket.id}`} className="font-bold text-folha-700">
            Gerar link →
          </Link>
        }
      >
        {inactiveItems.length > 0 && (
          <p className="mb-3 rounded-xl bg-milho-100 p-3 text-sm font-semibold">
            ⚠ {inactiveItems.map((i) => i.product.name).join(", ")} {inactiveItems.length > 1 ? "estão inativos e não aparecem" : "está inativo e não aparece"} para os clientes.
          </p>
        )}
        {basket.items.length === 0 && <p className="mb-4 text-tinta/60">Nenhum produto ainda.</p>}
        <ul className="space-y-3">
          {basket.items.map((item) => (
            <li key={item.id} className="rounded-2xl bg-creme/60 p-3">
              <div className="mb-2 flex items-center gap-3">
                <ProductThumb name={item.product.name} icon={item.product.icon} imageUrl={productImageSrc(item.product)} size="sm" muted={!item.product.active} />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/produtos/${item.productId}`} className="font-bold hover:underline">{item.product.name}</Link>
                  <p className="text-xs text-tinta/60">
                    {formatQuantity(item.quantity, item.product.unit)} × {formatBRL(toCents(item.product.price))} ={" "}
                    {formatBRL(item.quantity * toCents(item.product.price))}
                  </p>
                </div>
                <form action={removeBasketItemAction.bind(null, item.id)}>
                  <button className="rounded-lg px-2 py-1 text-sm font-bold text-tomate-600 hover:bg-tomate-50">Retirar da cesta</button>
                </form>
              </div>
              <ActionForm action={saveBasketItemAction} submitLabel="Salvar" inline variant="outline">
                <input type="hidden" name="basketId" value={basket.id} />
                <input type="hidden" name="productId" value={item.productId} />
                <label className="text-xs font-bold">
                  Qtd. original
                  <TextInput name="quantity" type="number" min={1} max={999} defaultValue={item.quantity} className="!w-20 !py-1.5" />
                </label>
                <label className="text-xs font-bold">
                  Mínimo
                  <TextInput name="minQuantity" type="number" min={0} max={999} defaultValue={item.minQuantity} className="!w-20 !py-1.5" />
                </label>
                <label className="text-xs font-bold">
                  Máximo
                  <TextInput name="maxQuantity" type="number" min={1} max={999} defaultValue={item.maxQuantity ?? ""} placeholder="—" className="!w-20 !py-1.5" />
                </label>
                <label className="text-xs font-bold">
                  Ordem
                  <TextInput name="sortOrder" type="number" min={0} max={9999} defaultValue={item.sortOrder} className="!w-20 !py-1.5" />
                </label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm font-bold">
                  <input type="checkbox" name="substitutable" defaultChecked={item.substitutable} className="h-5 w-5 accent-folha-600" />
                  Pode trocar
                </label>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-tinta/60">Mínimo 0 = o cliente pode retirar o item. Máximo vazio = limite padrão (99) ou o limite do produto.</p>

        <div className="mt-5 border-t border-creme-escuro pt-5">
          <h3 className="mb-3 font-bold">Adicionar produto</h3>
          {available.length === 0 ? (
            <p className="text-sm text-tinta/60">
              Todos os produtos ativos já estão na cesta. <Link href="/admin/produtos/novo" className="font-bold text-folha-700">Cadastrar produto</Link>
            </p>
          ) : (
            <ActionForm action={saveBasketItemAction} submitLabel="Adicionar à cesta" resetOnSuccess>
              <input type="hidden" name="basketId" value={basket.id} />
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Produto" className="sm:col-span-2">
                  <Select name="productId" required defaultValue="">
                    <option value="" disabled>Escolha...</option>
                    {available.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Quantidade">
                  <TextInput name="quantity" type="number" min={1} max={999} defaultValue={1} required />
                </Field>
                <Field label="Mínimo">
                  <TextInput name="minQuantity" type="number" min={0} max={999} defaultValue={0} required />
                </Field>
                <Field label="Máximo (opcional)">
                  <TextInput name="maxQuantity" type="number" min={1} max={999} />
                </Field>
                <div className="flex items-end sm:col-span-3">
                  <Checkbox name="substitutable" defaultChecked label="Cliente pode trocar este item" />
                </div>
              </div>
            </ActionForm>
          )}
        </div>
      </Card>

      <Card title="Dados e regras">
        <ActionForm action={updateBasketAction.bind(null, basket.id)} submitLabel="Salvar cesta">
          <BasketFields
            d={{
              ...basket,
              originalPriceCents: price,
              valueToleranceCents: toCentsOrNull(basket.valueTolerance),
              maxDiscountCents: toCentsOrNull(basket.maxDiscount),
              minFinalPriceCents: toCentsOrNull(basket.minFinalPrice),
            }}
          />
        </ActionForm>
      </Card>
    </div>
  );
}
