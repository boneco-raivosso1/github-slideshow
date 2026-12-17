import { Checkbox, Field, Select, TextArea, TextInput } from "@/components/admin/fields";
import { centsToInput } from "@/lib/money";
import { MODE_LABELS } from "@/lib/pricing/engine";
import { KIT_TYPE_LABELS } from "@/lib/whatsapp";

export interface BasketDefaults {
  name?: string;
  slug?: string;
  description?: string | null;
  kitType?: string;
  originalPriceCents?: number;
  active?: boolean;
  customizationMode?: string;
  allowRemovals?: boolean;
  allowIncreases?: boolean;
  allowSubstitutions?: boolean;
  allowExtraProducts?: boolean;
  minTotalUnits?: number | null;
  maxTotalUnits?: number | null;
  valueToleranceCents?: number | null;
  removalDiscountPercent?: number;
  maxDiscountCents?: number | null;
  minFinalPriceCents?: number | null;
}

export function BasketFields({ d = {} }: { d?: BasketDefaults }) {
  return (
    <div className="space-y-6">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-display text-lg font-extrabold">Dados da cesta</legend>
        <Field label="Nome *" className="sm:col-span-2">
          <TextInput name="name" required maxLength={120} defaultValue={d.name} placeholder="Cesta Básica Grande" />
        </Field>
        <Field label="Preço da cesta (R$) *">
          <TextInput name="originalPrice" required inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(d.originalPriceCents)} />
        </Field>
        <Field label="Tipo de kit">
          <Select name="kitType" defaultValue={d.kitType ?? "CESTA_BASICA"}>
            {Object.entries(KIT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="Descrição" className="sm:col-span-2" hint="Aparece para o cliente no topo da página.">
          <TextArea name="description" maxLength={1000} defaultValue={d.description ?? ""} />
        </Field>
        <Field label="Identificador (opcional)" hint="Gerado a partir do nome se ficar vazio.">
          <TextInput name="slug" maxLength={60} pattern="[a-z0-9-]+" defaultValue={d.slug ?? ""} />
        </Field>
        <div className="flex items-end">
          <Checkbox name="active" defaultChecked={d.active ?? true} label="Cesta ativa" hint="Cestas inativas bloqueiam todos os seus links." />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 font-display text-lg font-extrabold">Regras de personalização</legend>
        <Field label="Modalidade *" className="sm:col-span-2">
          <Select name="customizationMode" defaultValue={d.customizationMode ?? "EQUIVALENT_VALUE"}>
            {Object.entries(MODE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <ul className="space-y-1 rounded-2xl bg-creme/60 p-4 text-sm text-tinta/75 sm:col-span-2">
          <li><strong>Troca por valor equivalente:</strong> o preço não muda; o valor dos itens finais não pode passar do valor dos itens originais (+ tolerância). Retiradas não dão desconto.</li>
          <li><strong>Retirada com desconto:</strong> retirar ou diminuir gera desconto (percentual abaixo, com teto opcional); produtos a mais são cobrados pelo preço unitário.</li>
          <li><strong>Troca livre com preço fixo:</strong> o cliente troca por qualquer produto ativo; o preço não muda. Use limites de itens e a tolerância para controlar.</li>
        </ul>
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          <Checkbox name="allowRemovals" defaultChecked={d.allowRemovals ?? true} label="Permitir retirar/diminuir" />
          <Checkbox name="allowIncreases" defaultChecked={d.allowIncreases ?? true} label="Permitir aumentar quantidades" />
          <Checkbox name="allowSubstitutions" defaultChecked={d.allowSubstitutions ?? true} label="Permitir trocas" />
          <Checkbox name="allowExtraProducts" defaultChecked={d.allowExtraProducts ?? false} label="Permitir produtos extras" hint="Produtos marcados como “pode ser adicionado como extra”." />
        </div>
        <Field label="Mínimo de itens na cesta" hint="Soma de todas as unidades. Vazio = sem limite.">
          <TextInput name="minTotalUnits" type="number" min={1} defaultValue={d.minTotalUnits ?? ""} />
        </Field>
        <Field label="Máximo de itens na cesta" hint="Vazio = sem limite.">
          <TextInput name="maxTotalUnits" type="number" min={1} defaultValue={d.maxTotalUnits ?? ""} />
        </Field>
        <Field label="Tolerância de valor (R$)" hint="Quanto o valor dos itens pode ultrapassar o original. Equivalente: vazio = 0. Troca livre: vazio = sem limite.">
          <TextInput name="valueTolerance" inputMode="decimal" defaultValue={centsToInput(d.valueToleranceCents)} />
        </Field>
        <Field label="Desconto por retirada (%)" hint="Apenas “retirada com desconto”. 100 = desconta o valor integral.">
          <TextInput name="removalDiscountPercent" type="number" min={0} max={100} required defaultValue={d.removalDiscountPercent ?? 100} />
        </Field>
        <Field label="Desconto máximo (R$)" hint="Apenas “retirada com desconto”. Vazio = sem teto.">
          <TextInput name="maxDiscount" inputMode="decimal" defaultValue={centsToInput(d.maxDiscountCents)} />
        </Field>
        <Field label="Preço final mínimo (R$)" hint="Apenas “retirada com desconto”. Vazio = sem mínimo.">
          <TextInput name="minFinalPrice" inputMode="decimal" defaultValue={centsToInput(d.minFinalPriceCents)} />
        </Field>
      </fieldset>
    </div>
  );
}
