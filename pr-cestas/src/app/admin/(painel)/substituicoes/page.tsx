import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/admin/fields";
import { RuleForm } from "@/components/admin/RuleForm";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { prisma } from "@/lib/db";
import { formatBRL, toCents } from "@/lib/money";
import { deleteRuleAction, toggleRuleAction } from "./actions";

export default async function SubstitutionsPage() {
  const [rules, products, baskets] = await Promise.all([
    prisma.substitutionRule.findMany({
      include: { fromProduct: true, toProduct: true, basket: { select: { name: true } } },
      orderBy: [{ fromProduct: { name: "asc" } }, { createdAt: "asc" }],
    }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.basket.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trocas de produtos"
        description="Defina quais produtos podem substituir outros, a equivalência de quantidades e as taxas de troca."
      />
      <Card
        title="Nova troca"
        description="Nas modalidades “valor equivalente” e “retirada com desconto”, o cliente só pode trocar pelos produtos cadastrados aqui. Na “troca livre”, qualquer produto ativo é aceito e estas regras só ajustam equivalência e taxas."
      >
        <RuleForm products={products} baskets={baskets} />
      </Card>

      {rules.length === 0 ? (
        <EmptyState>Nenhuma troca cadastrada ainda.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-3xl bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-creme text-xs uppercase text-tinta/60">
              <tr>
                <th className="p-3">Original</th>
                <th className="p-3">Substituto</th>
                <th className="p-3">Equivalência</th>
                <th className="p-3">Taxa</th>
                <th className="p-3">Vale para</th>
                <th className="p-3">Situação</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-creme-escuro">
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-bold">
                    <Link href={`/admin/produtos/${r.fromProductId}`} className="hover:underline">{r.fromProduct.name}</Link>
                  </td>
                  <td className="p-3">{r.toProduct.name}{!r.toProduct.active && " (produto inativo)"}</td>
                  <td className="p-3">{r.fromQuantity} → {r.toQuantity}</td>
                  <td className="p-3">{toCents(r.extraCharge) > 0 ? `${formatBRL(toCents(r.extraCharge))}/un` : "—"}</td>
                  <td className="p-3">{r.basket?.name ?? "Todas as cestas"}</td>
                  <td className="p-3"><ActiveBadge active={r.active} /></td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <form action={toggleRuleAction.bind(null, r.id)}>
                        <button className="rounded-lg px-2 py-1 font-bold text-folha-700 hover:bg-folha-50">{r.active ? "Desativar" : "Ativar"}</button>
                      </form>
                      <form action={deleteRuleAction.bind(null, r.id)}>
                        <button className="rounded-lg px-2 py-1 font-bold text-tomate-600 hover:bg-tomate-50">Excluir</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
