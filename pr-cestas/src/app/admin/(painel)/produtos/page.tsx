import Link from "next/link";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { EmptyState, PageHeader } from "@/components/admin/fields";
import { ButtonLink } from "@/components/ui/button";
import { ProductThumb } from "@/components/ui/product-thumb";
import { prisma } from "@/lib/db";
import { formatBRL, toCents } from "@/lib/money";
import { productImageSrc } from "@/lib/services/catalog";
import { toggleProductAction } from "./actions";

export default async function ProductsPage({ searchParams }: PageProps<"/admin/produtos">) {
  const { q, status } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const filter = status === "inativos" ? false : status === "todos" ? undefined : true;

  const products = await prisma.product.findMany({
    where: {
      ...(filter === undefined ? {} : { active: filter }),
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { _count: { select: { basketItems: true, rulesFrom: true } } },
  });

  return (
    <div>
      <PageHeader title="Produtos" description="Cadastro de produtos, preços e unidades." actions={<ButtonLink href="/admin/produtos/novo">+ Novo produto</ButtonLink>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={query} placeholder="Buscar produto..." className="h-11 flex-1 rounded-xl border-2 border-creme-escuro bg-white px-3" />
        <select name="status" defaultValue={typeof status === "string" ? status : "ativos"} className="h-11 rounded-xl border-2 border-creme-escuro bg-white px-3">
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
          <option value="todos">Todos</option>
        </select>
        <button className="h-11 rounded-xl bg-folha-600 px-4 font-bold text-white">Filtrar</button>
      </form>

      {products.length === 0 ? (
        <EmptyState>Nenhum produto encontrado.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {products.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
              <ProductThumb name={p.name} icon={p.icon} imageUrl={productImageSrc(p)} size="sm" />
              <Link href={`/admin/produtos/${p.id}`} className="min-w-0 flex-1">
                <span className="block font-bold hover:underline">{p.name}</span>
                <span className="block text-sm text-tinta/60">
                  {formatBRL(toCents(p.price))} / {p.unit}
                  {p.category && ` · ${p.category}`} · em {p._count.basketItems} cesta(s) · {p._count.rulesFrom} troca(s)
                </span>
              </Link>
              <ActiveBadge active={p.active} />
              <form action={toggleProductAction.bind(null, p.id)}>
                <button className="rounded-xl px-3 py-2 text-sm font-bold text-folha-700 hover:bg-folha-50">
                  {p.active ? "Desativar" : "Ativar"}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
