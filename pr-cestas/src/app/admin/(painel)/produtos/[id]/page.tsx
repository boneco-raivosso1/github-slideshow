import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/fields";
import { ProductFields } from "@/components/admin/ProductFields";
import { RuleForm } from "@/components/admin/RuleForm";
import { prisma } from "@/lib/db";
import { formatBRL, toCents } from "@/lib/money";
import { productImageSrc } from "@/lib/services/catalog";
import { deleteProductAction, updateProductAction } from "../actions";

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/produtos/[id]">) {
  const { id } = await params;
  const { criado } = await searchParams;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      rulesFrom: { include: { toProduct: true, basket: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
      basketItems: { include: { basket: { select: { id: true, name: true } } } },
    },
  });
  if (!product) notFound();
  const [products, baskets] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.basket.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={product.name} description="Editar produto" actions={<Link href="/admin/produtos" className="font-bold text-folha-700">← Produtos</Link>} />
      {criado && <p className="rounded-xl bg-folha-50 p-3 font-semibold text-folha-700">Produto cadastrado com sucesso.</p>}

      <Card>
        <ActionForm action={updateProductAction.bind(null, product.id)} submitLabel="Salvar alterações">
          <ProductFields
            d={{
              ...product,
              priceCents: toCents(product.price),
              imageSrc: productImageSrc(product),
              hasUploadedImage: Boolean(product.imageId),
            }}
          />
        </ActionForm>
      </Card>

      <Card title="Pode ser trocado por" description="Produtos que o cliente pode escolher no lugar deste.">
        {product.rulesFrom.length === 0 ? (
          <p className="mb-4 text-sm text-tinta/60">Nenhuma troca cadastrada para este produto.</p>
        ) : (
          <ul className="mb-4 space-y-1 text-sm">
            {product.rulesFrom.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-creme/60 px-3 py-2">
                <span>
                  {r.fromQuantity} {product.unit} → <strong>{r.toQuantity} × {r.toProduct.name}</strong>
                  {toCents(r.extraCharge) > 0 && ` (+ ${formatBRL(toCents(r.extraCharge))}/un)`}
                </span>
                <span className="text-tinta/60">
                  {r.basket ? `Só na cesta ${r.basket.name}` : "Todas as cestas"} {!r.active && "· inativa"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <RuleForm products={products} baskets={baskets} fixedFromProductId={product.id} />
        <p className="mt-3 text-sm">
          <Link href="/admin/substituicoes" className="font-bold text-folha-700">
            Gerenciar todas as trocas →
          </Link>
        </p>
      </Card>

      <Card title="Cestas que usam este produto">
        {product.basketItems.length === 0 ? (
          <p className="text-sm text-tinta/60">Nenhuma.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {product.basketItems.map((i) => (
              <li key={i.id}>
                <Link href={`/admin/cestas/${i.basket.id}`} className="inline-block rounded-xl bg-creme px-3 py-1.5 font-bold text-folha-700">
                  {i.basket.name} ({i.quantity})
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Excluir produto" description="Só é possível excluir produtos que não estão em nenhuma cesta. Prefira desativar.">
        <ActionForm
          action={deleteProductAction.bind(null, product.id)}
          submitLabel="Excluir definitivamente"
          variant="danger"
          confirmMessage={`Excluir "${product.name}" definitivamente?`}
        >
          {null}
        </ActionForm>
      </Card>
    </div>
  );
}
