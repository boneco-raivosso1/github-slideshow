import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/admin/fields";
import { STATUS_LABELS, StatusBadge } from "@/components/admin/StatusBadge";
import { prisma } from "@/lib/db";
import { formatBRL, formatSignedBRL, toCents } from "@/lib/money";
import { formatPhone } from "@/lib/phone";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const PAGE_SIZE = 30;

export default async function CustomizationsPage({ searchParams }: PageProps<"/admin/personalizacoes">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in STATUS_LABELS ? (sp.status as keyof typeof STATUS_LABELS) : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Number(sp.pagina) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { code: { contains: q, mode: "insensitive" as const } },
            { customer: { name: { contains: q, mode: "insensitive" as const } } },
            { customer: { phone: { contains: q.replace(/\D/g, "") || q } } },
          ],
        }
      : {}),
  };
  const [total, items] = await Promise.all([
    prisma.basketCustomization.count({ where }),
    prisma.basketCustomization.findMany({
      where,
      include: { customer: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), pagina: String(p) })}`;

  return (
    <div>
      <PageHeader title="Personalizações" description="Registro de todas as cestas personalizadas pelos clientes." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Código, nome ou telefone" className="h-11 flex-1 rounded-xl border-2 border-creme-escuro bg-white px-3" />
        <select name="status" defaultValue={status ?? ""} className="h-11 rounded-xl border-2 border-creme-escuro bg-white px-3">
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <button className="h-11 rounded-xl bg-folha-600 px-4 font-bold text-white">Filtrar</button>
      </form>
      <p className="mb-3 text-sm text-tinta/60">
        “Confirmada na página” e “WhatsApp aberto” não garantem que a mensagem chegou: confira na conversa do WhatsApp.
      </p>

      {items.length === 0 ? (
        <EmptyState>Nenhuma personalização encontrada.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((c) => {
            const diff = toCents(c.difference);
            return (
              <li key={c.id}>
                <Link href={`/admin/personalizacoes/${c.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-folha-200">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {c.customer.name} <span className="font-mono text-sm text-tinta/60">{c.code}</span>
                    </p>
                    <p className="text-sm text-tinta/60">
                      {c.basketName} · {formatPhone(c.customer.phone)} · {dateFmt.format(c.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatBRL(toCents(c.finalPrice))}</p>
                    {diff !== 0 && <p className="text-xs text-tinta/60">{formatSignedBRL(diff)}</p>}
                  </div>
                  <StatusBadge status={c.status} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-center gap-3" aria-label="Paginação">
          {page > 1 && <Link href={qs(page - 1)} className="font-bold text-folha-700">← Anterior</Link>}
          <span className="text-sm">Página {page} de {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="font-bold text-folha-700">Próxima →</Link>}
        </nav>
      )}
    </div>
  );
}
