import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/admin/CopyButton";
import { Card, PageHeader } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { formatBRL, formatSignedBRL, toCents } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { MODE_LABELS } from "@/lib/pricing/engine";
import { formatQuantity } from "@/lib/units";
import { buildShareUrl } from "@/lib/whatsapp";
import { setCustomizationStatusAction } from "../actions";

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

const CHANGE: Record<string, { label: string; tone: "verde" | "vermelho" | "laranja" | "amarelo" | "cinza" }> = {
  UNCHANGED: { label: "Sem alteração", tone: "cinza" },
  INCREASED: { label: "Aumentado", tone: "verde" },
  DECREASED: { label: "Reduzido", tone: "amarelo" },
  REMOVED: { label: "Retirado", tone: "vermelho" },
  SUBSTITUTED: { label: "Substituto", tone: "laranja" },
  ADDED: { label: "Adicionado", tone: "verde" },
};

export default async function CustomizationDetailPage({ params }: PageProps<"/admin/personalizacoes/[id]">) {
  const { id } = await params;
  const c = await prisma.basketCustomization.findUnique({
    where: { id },
    include: { customer: true, items: { orderBy: { sortOrder: "asc" } }, shareLink: { select: { label: true, token: true } } },
  });
  if (!c) notFound();
  const changes = Array.isArray(c.changes) ? (c.changes as string[]) : [];
  const money = (v: { toString(): string }) => formatBRL(toCents(v));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Pedido ${c.code}`}
        description={`${c.basketName} · ${dateFmt.format(c.createdAt)}`}
        actions={<Link href="/admin/personalizacoes" className="font-bold text-folha-700">← Personalizações</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Itens" description={`Modalidade: ${MODE_LABELS[c.mode]}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-xs uppercase text-tinta/60">
                  <tr>
                    <th className="py-2">Produto</th>
                    <th className="py-2">Original</th>
                    <th className="py-2">Final</th>
                    <th className="py-2">Situação</th>
                    <th className="py-2 text-right">Valor ref.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-creme-escuro">
                  {c.items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 font-bold">
                        {i.productName}
                        {i.replacedProductName && (
                          <span className="block text-xs font-normal text-tinta/60">
                            no lugar de {i.replacedProductName} ({i.replacedQuantity})
                          </span>
                        )}
                      </td>
                      <td className="py-2">{i.originalQuantity}</td>
                      <td className="py-2">{formatQuantity(i.finalQuantity, i.unit)}</td>
                      <td className="py-2"><Badge tone={CHANGE[i.changeType]!.tone}>{CHANGE[i.changeType]!.label}</Badge></td>
                      <td className="py-2 text-right">{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Alterações registradas">
            {changes.length === 0 ? (
              <p className="text-tinta/60">Nenhuma alteração — cesta original.</p>
            ) : (
              <ul className="list-inside list-disc space-y-1">
                {changes.map((ch) => <li key={ch}>{ch}</li>)}
              </ul>
            )}
            {c.notes && <p className="mt-4 rounded-xl bg-milho-100 p-3"><strong>Observações do cliente:</strong> {c.notes}</p>}
          </Card>

          <Card title="Mensagem gerada para o WhatsApp">
            <pre className="whitespace-pre-wrap break-words rounded-xl bg-creme p-4 font-sans text-sm">{c.whatsappMessage}</pre>
            <div className="mt-3"><CopyButton text={c.whatsappMessage} label="Copiar mensagem" /></div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Situação">
            <StatusBadge status={c.status} />
            {c.whatsappOpenedAt && <p className="mt-2 text-sm text-tinta/60">Cliente abriu o WhatsApp em {dateFmt.format(c.whatsappOpenedAt)}.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={setCustomizationStatusAction.bind(null, c.id, "APPROVED")}>
                <button className={buttonClass("primary", "sm")} disabled={c.status === "APPROVED"}>Marcar aprovada</button>
              </form>
              <form action={setCustomizationStatusAction.bind(null, c.id, "CANCELED")}>
                <button className={buttonClass("danger", "sm")} disabled={c.status === "CANCELED"}>Cancelar</button>
              </form>
            </div>
          </Card>

          <Card title="Cliente">
            <p className="font-bold">{c.customer.name}</p>
            <p>{formatPhone(c.customer.phone)}</p>
            {c.customer.phone && (
              <a
                href={buildShareUrl(`Olá, ${c.customer.name}! Sobre a sua cesta ${c.code}: `, c.customer.phone)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("whatsapp", "sm", "mt-3")}
              >
                Conversar no WhatsApp
              </a>
            )}
            <p className="mt-3 text-xs text-tinta/60">Link usado: {c.shareLink.label ?? c.shareLink.token}</p>
          </Card>

          <Card title="Valores">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt>Valor original</dt><dd className="font-bold">{money(c.originalPrice)}</dd></div>
              <div className="flex justify-between"><dt>Itens originais (ref.)</dt><dd>{money(c.originalItemsValue)}</dd></div>
              <div className="flex justify-between"><dt>Itens finais (ref.)</dt><dd>{money(c.finalItemsValue)}</dd></div>
              {toCents(c.discount) > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd>- {money(c.discount)}</dd></div>}
              {toCents(c.surcharge) > 0 && <div className="flex justify-between"><dt>Acréscimo</dt><dd>+ {money(c.surcharge)}</dd></div>}
              {toCents(c.substitutionFees) > 0 && <div className="flex justify-between"><dt>Taxas de troca</dt><dd>+ {money(c.substitutionFees)}</dd></div>}
              <div className="flex justify-between"><dt>Diferença</dt><dd>{formatSignedBRL(toCents(c.difference))}</dd></div>
              <div className="flex justify-between border-t border-creme-escuro pt-2 text-base"><dt className="font-bold">Valor final</dt><dd className="font-extrabold">{money(c.finalPrice)}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
