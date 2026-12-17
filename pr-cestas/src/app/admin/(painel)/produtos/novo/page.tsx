import { ActionForm } from "@/components/admin/ActionForm";
import { Card, PageHeader } from "@/components/admin/fields";
import { ProductFields } from "@/components/admin/ProductFields";
import { createProductAction } from "../actions";

export default function NewProductPage() {
  return (
    <div>
      <PageHeader title="Novo produto" />
      <Card>
        <ActionForm action={createProductAction} submitLabel="Cadastrar produto">
          <ProductFields />
        </ActionForm>
      </Card>
    </div>
  );
}
