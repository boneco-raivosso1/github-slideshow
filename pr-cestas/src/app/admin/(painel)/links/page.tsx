import { headers } from "next/headers";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { CopyButton } from "@/components/admin/CopyButton";
import { Card, EmptyState, Field, PageHeader, Select, TextInput } from "@/components/admin/fields";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { linkStatus, shareLinkUrl, type LinkStatus } from "@/lib/services/share-links";
import { buildShareUrl } from "@/lib/whatsapp";
import { createShareLinkAction, toggleShareLinkAction } from "./actions";

const STATUS: Record<LinkStatus, { label: string; tone: "verde" | "vermelho" | "cinza" | "amarelo" }> = {
  ok: { label: "Ativo", tone: "verde" },
  not_found: { label: "—", tone: "cinza" },
  inactive: { label: "Desativado", tone: "cinza" },
  expired: { label: "Expirado", tone: "vermelho" },
  exhausted: { label: "Usos esgotados", tone: "amarelo" },
  basket_inactive: { label: "Cesta inativa", tone: "amarelo" },
};

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function LinksPage({ searchParams }: PageProps<"/admin/links">) {
  const { cesta } = await searchParams;
  const basketFilter = typeof cesta === "string" ? cesta : undefined;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  const [baskets, links] = await Promise.all([
    prisma.basket.findMany({ select: { id: true, name: true, active: true }, orderBy: { name: "asc" } }),
    prisma.shareLink.findMany({
      where: basketFilter ? { basketId: basketFilter } : {},
      include: { basket: { select: { name: true, active: true } }, _count: { select: { customizations: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Links para clientes" description="Gere links gerais por cesta ou links específicos para um cliente." />

      <Card title="Gerar novo link" description="Link geral: deixe os dados do cliente em branco. Link de cliente: informe nome/telefone (o telefone vira opcional para ele).">
        {baskets.length === 0 ? (
          <p className="text-tinta/60">Cadastre uma cesta primeiro.</p>
        ) : (
          <ActionForm action={createShareLinkAction} submitLabel="Gerar link" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Cesta *">
                <Select name="basketId" required defaultValue={basketFilter ?? baskets[0]!.id}>
                  {baskets.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}{b.active ? "" : " (inativa)"}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Identificação interna" hint="Ex.: Grupo do bairro, Campanha maio.">
                <TextInput name="label" maxLength={80} />
              </Field>
              <Field label="Nome do cliente">
                <TextInput name="customerName" maxLength={80} />
              </Field>
              <Field label="Telefone do cliente">
                <TextInput name="customerPhone" type="tel" placeholder="(41) 99999-9999" maxLength={20} />
              </Field>
              <Field label="Expira em" hint="Opcional. Horário de Brasília.">
                <TextInput name="expiresAt" type="datetime-local" />
              </Field>
              <Field label="Limite de usos" hint="Opcional. 1 = link de uso único.">
                <TextInput name="maxUses" type="number" min={1} max={10000} />
              </Field>
            </div>
          </ActionForm>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">Filtrar:</span>
        <Link href="/admin/links" className={`rounded-full px-3 py-1 font-bold ${!basketFilter ? "bg-folha-600 text-white" : "bg-white"}`}>Todas</Link>
        {baskets.map((b) => (
          <Link key={b.id} href={`/admin/links?cesta=${b.id}`} className={`rounded-full px-3 py-1 font-bold ${basketFilter === b.id ? "bg-folha-600 text-white" : "bg-white"}`}>
            {b.name}
          </Link>
        ))}
      </div>

      {links.length === 0 ? (
        <EmptyState>Nenhum link gerado ainda.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {links.map((l) => {
            const url = shareLinkUrl(l.token, origin);
            const status = STATUS[linkStatus(l)];
            const greeting = l.customerName ? `Olá, ${l.customerName}! ` : "Olá! ";
            const shareText = `${greeting}Monte sua ${l.basket.name} do seu jeito: ${url}`;
            return (
              <li key={l.id} className="rounded-3xl bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {l.basket.name}
                      {l.label && <span className="font-normal text-tinta/60"> · {l.label}</span>}
                    </p>
                    {(l.customerName || l.customerPhone) && (
                      <p className="text-sm">
                        Cliente: {l.customerName ?? "—"} {l.customerPhone && `· ${formatPhone(l.customerPhone)}`}
                      </p>
                    )}
                    <p className="text-xs text-tinta/60">
                      Criado em {dateFmt.format(l.createdAt)} · {l.useCount}
                      {l.maxUses != null && `/${l.maxUses}`} uso(s)
                      {l.expiresAt && ` · expira em ${dateFmt.format(l.expiresAt)}`}
                    </p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
                <p className="mt-2 break-all rounded-xl bg-creme px-3 py-2 font-mono text-sm">{url}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton text={url} />
                  <a href={buildShareUrl(shareText, l.customerPhone)} target="_blank" rel="noopener noreferrer" className={buttonClass("whatsapp", "sm")}>
                    Enviar pelo WhatsApp
                  </a>
                  <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost", "sm")}>Abrir ↗</a>
                  <form action={toggleShareLinkAction.bind(null, l.id)}>
                    <button className={buttonClass(l.active ? "danger" : "outline", "sm")}>{l.active ? "Desativar" : "Reativar"}</button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
