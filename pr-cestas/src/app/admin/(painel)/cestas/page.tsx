import Link from "next/link";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { EmptyState, PageHeader } from "@/components/admin/fields";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { formatBRL, toCents } from "@/lib/money";
import { MODE_LABELS } from "@/lib/pricing/engine";
import { KIT_TYPE_LABELS } from "@/lib/whatsapp";
import { toggleBasketAction } from "./actions";

export default async function BasketsPage() {
  const baskets = await prisma.basket.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { _count: { select: { items: true, shareLinks: true, customizations: true } } },
  });
  return (
    <div>
      <PageHeader title="Cestas e kits" description="Composição, preço e regras de cada cesta." actions={<ButtonLink href="/admin/cestas/nova">+ Nova cesta</ButtonLink>} />
      {baskets.length === 0 ? (
        <EmptyState>Nenhuma cesta cadastrada. Comece cadastrando os produtos e depois crie a cesta.</EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {baskets.map((b) => (
            <li key={b.id} className="rounded-3xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/admin/cestas/${b.id}`} className="font-display text-xl font-extrabold hover:underline">{b.name}</Link>
                <ActiveBadge active={b.active} />
              </div>
              <p className="font-bold text-folha-700">{formatBRL(toCents(b.originalPrice))}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                <Badge tone="laranja">{KIT_TYPE_LABELS[b.kitType]}</Badge>
                <Badge tone="verde">{MODE_LABELS[b.customizationMode]}</Badge>
              </div>
              <p className="mt-2 text-sm text-tinta/60">
                {b._count.items} produtos · {b._count.shareLinks} links · {b._count.customizations} personalizações
              </p>
              <div className="mt-3 flex gap-2">
                <ButtonLink href={`/admin/cestas/${b.id}`} variant="outline" size="sm">Editar</ButtonLink>
                <form action={toggleBasketAction.bind(null, b.id)}>
                  <button className="h-9 rounded-xl px-3 text-sm font-bold text-folha-700 hover:bg-folha-50">{b.active ? "Desativar" : "Ativar"}</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
