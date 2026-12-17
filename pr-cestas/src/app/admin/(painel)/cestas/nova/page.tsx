import { ActionForm } from "@/components/admin/ActionForm";
import { BasketFields } from "@/components/admin/BasketFields";
import { Card, PageHeader } from "@/components/admin/fields";
import { createBasketAction } from "../actions";

export default function NewBasketPage() {
  return (
    <div>
      <PageHeader title="Nova cesta" description="Depois de criar, adicione os produtos e gere os links." />
      <Card>
        <ActionForm action={createBasketAction} submitLabel="Criar cesta">
          <BasketFields />
        </ActionForm>
      </Card>
    </div>
  );
}
