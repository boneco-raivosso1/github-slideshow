import Link from "next/link";
import { Card, PageHeader } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ButtonLink } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { formatBRL, toCents } from "@/lib/money";
import { getStoreSettings } from "@/lib/services/settings";

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export default async function DashboardPage() {
  const since = daysAgo(7);
  const [settings, activeBaskets, activeProducts, activeLinks, weekCount, recent] = await Promise.all([
    getStoreSettings(),
    prisma.basket.count({ where: { active: true } }),
    prisma.product.count({ where: { active: true } }),
    prisma.shareLink.count({ where: { active: true } }),
    prisma.basketCustomization.count({ where: { createdAt: { gte: since } } }),
    prisma.basketCustomization.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { customer: { select: { name: true } } },
    }),
  ]);

  const stats = [
    { label: "Personalizações (7 dias)", value: weekCount, href: "/admin/personalizacoes" },
    { label: "Cestas ativas", value: activeBaskets, href: "/admin/cestas" },
    { label: "Produtos ativos", value: activeProducts, href: "/admin/produtos" },
    { label: "Links ativos", value: activeLinks, href: "/admin/links" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Painel" description="Resumo das cestas e personalizações." actions={<ButtonLink href="/admin/links">+ Novo link</ButtonLink>} />

      {!settings.whatsappNumber && (
        <div role="alert" className="rounded-2xl border-2 border-milho-300 bg-milho-100 p-4 font-semibold">
          ⚠ Configure o número de WhatsApp da loja em{" "}
          <Link href="/admin/configuracoes" className="underline">
            Ajustes
          </Link>
          . Sem ele, os clientes não conseguem finalizar.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-3xl bg-white p-4 shadow-sm transition hover:ring-2 hover:ring-folha-200">
            <p className="font-display text-3xl font-extrabold text-folha-700">{s.value}</p>
            <p className="text-sm font-semibold text-tinta/65">{s.label}</p>
          </Link>
        ))}
      </div>

      <Card title="Últimas personalizações" actions={<Link href="/admin/personalizacoes" className="font-bold text-folha-700">Ver todas →</Link>}>
        {recent.length === 0 ? (
          <p className="text-tinta/60">Nenhuma personalização ainda.</p>
        ) : (
          <ul className="divide-y divide-creme-escuro">
            {recent.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/personalizacoes/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-creme/50">
                  <span>
                    <span className="font-bold">{c.customer.name}</span>{" "}
                    <span className="text-sm text-tinta/60">· {c.basketName} · {c.code}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-bold">{formatBRL(toCents(c.finalPrice))}</span>
                    <StatusBadge status={c.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
