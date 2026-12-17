import { Checkbox, Field, TextArea, TextInput } from "@/components/admin/fields";
import { ProductThumb } from "@/components/ui/product-thumb";
import { centsToInput } from "@/lib/money";

export interface ProductDefaults {
  name?: string;
  description?: string | null;
  category?: string | null;
  unit?: string;
  priceCents?: number;
  icon?: string | null;
  imageUrl?: string | null;
  imageSrc?: string | null;
  hasUploadedImage?: boolean;
  active?: boolean;
  allowAsAddition?: boolean;
  maxQuantityPerOrder?: number | null;
}

const UNITS = ["unidade", "pacote", "kg", "g", "caixa", "lata", "garrafa", "fardo", "dúzia", "maço", "bandeja", "litro"];

export function ProductFields({ d = {} }: { d?: ProductDefaults }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome do produto *" className="sm:col-span-2" hint="Inclua marca/tamanho se for útil, ex.: Arroz tipo 1 (5 kg).">
        <TextInput name="name" required maxLength={120} defaultValue={d.name} />
      </Field>
      <Field label="Preço unitário (R$) *" hint="Usado para calcular trocas, descontos e acréscimos.">
        <TextInput name="price" required inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(d.priceCents)} />
      </Field>
      <Field label="Unidade de medida *" hint="No singular. O sistema faz o plural.">
        <TextInput name="unit" required maxLength={30} list="unidades" defaultValue={d.unit ?? "unidade"} />
        <datalist id="unidades">
          {UNITS.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </Field>
      <Field label="Categoria">
        <TextInput name="category" maxLength={60} placeholder="Mercearia, Hortifrúti, Carnes..." defaultValue={d.category ?? ""} />
      </Field>
      <Field label="Ícone (emoji)" hint="Exibido quando não há imagem. Ex.: 🍚 🫘 ☕">
        <TextInput name="icon" maxLength={16} defaultValue={d.icon ?? ""} />
      </Field>
      <Field label="Descrição" className="sm:col-span-2">
        <TextArea name="description" maxLength={500} defaultValue={d.description ?? ""} />
      </Field>

      <div className="space-y-3 rounded-2xl bg-creme/60 p-4 sm:col-span-2">
        <p className="font-bold">Imagem</p>
        <div className="flex items-center gap-4">
          <ProductThumb name={d.name ?? ""} icon={d.icon} imageUrl={d.imageSrc} size="lg" />
          <div className="flex-1 space-y-3">
            <Field label="Enviar arquivo" hint="JPG, PNG ou WEBP, até 2 MB.">
              <input name="imageFile" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" />
            </Field>
            <Field label="ou URL da imagem (https://)">
              <TextInput name="imageUrl" type="url" maxLength={500} placeholder="https://..." defaultValue={d.imageUrl ?? ""} />
            </Field>
            {d.hasUploadedImage && <Checkbox name="removeImage" label="Remover a imagem enviada" />}
          </div>
        </div>
      </div>

      <Field label="Limite por pedido" hint="Máximo de unidades deste produto em uma cesta (opcional).">
        <TextInput name="maxQuantityPerOrder" type="number" min={1} max={999} defaultValue={d.maxQuantityPerOrder ?? ""} />
      </Field>
      <div className="space-y-2 sm:col-span-2">
        <Checkbox name="active" defaultChecked={d.active ?? true} label="Produto ativo" hint="Produtos inativos não aparecem para os clientes." />
        <Checkbox
          name="allowAsAddition"
          defaultChecked={d.allowAsAddition ?? false}
          label="Pode ser adicionado como extra"
          hint="Aparece em “Quer acrescentar algo?” nas cestas que permitem produtos extras."
        />
      </div>
    </div>
  );
}
