import { createRuleAction } from "@/app/admin/(painel)/substituicoes/actions";
import { ActionForm } from "./ActionForm";
import { Field, Select, TextInput } from "./fields";

interface Option {
  id: string;
  name: string;
}

/** Formulário para cadastrar "produto X pode ser trocado por produto Y". */
export function RuleForm({ products, baskets, fixedFromProductId }: { products: Option[]; baskets: Option[]; fixedFromProductId?: string }) {
  return (
    <ActionForm action={createRuleAction} submitLabel="Adicionar troca" resetOnSuccess>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fixedFromProductId ? (
          <input type="hidden" name="fromProductId" value={fixedFromProductId} />
        ) : (
          <Field label="Produto original *">
            <Select name="fromProductId" required defaultValue="">
              <option value="" disabled>Escolha...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Pode ser trocado por *">
          <Select name="toProductId" required defaultValue="">
            <option value="" disabled>Escolha...</option>
            {products
              .filter((p) => p.id !== fixedFromProductId)
              .map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
          </Select>
        </Field>
        <Field label="Vale para">
          <Select name="basketId" defaultValue="">
            <option value="">Todas as cestas</option>
            {baskets.map((b) => (
              <option key={b.id} value={b.id}>Só: {b.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Equivalência" hint="Ex.: 1 café = 2 achocolatados.">
          <div className="flex items-center gap-2">
            <TextInput name="fromQuantity" type="number" min={1} max={99} defaultValue={1} required aria-label="Quantidade do original" />
            <span className="font-bold">=</span>
            <TextInput name="toQuantity" type="number" min={1} max={99} defaultValue={1} required aria-label="Quantidade do substituto" />
          </div>
        </Field>
        <Field label="Taxa de troca por unidade (R$)" hint="Diferença de preço cobrada do cliente. Deixe vazio para nenhuma.">
          <TextInput name="extraCharge" inputMode="decimal" placeholder="0,00" />
        </Field>
      </div>
    </ActionForm>
  );
}
