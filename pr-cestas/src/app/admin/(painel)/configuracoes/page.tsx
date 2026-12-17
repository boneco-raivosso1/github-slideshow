import { ActionForm } from "@/components/admin/ActionForm";
import { Card, Field, PageHeader, TextInput } from "@/components/admin/fields";
import { ActiveBadge } from "@/components/admin/StatusBadge";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatPhone } from "@/lib/phone";
import { getStoreSettings } from "@/lib/services/settings";
import { changePasswordAction, createAdminAction, saveSettingsAction, toggleAdminAction } from "./actions";

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [settings, admins] = await Promise.all([
    getStoreSettings(),
    prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, active: true, lastLoginAt: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Ajustes" description="WhatsApp da loja, textos e acesso ao painel." />

      <Card title="Loja e WhatsApp" description="O número abaixo recebe as mensagens dos clientes.">
        <ActionForm action={saveSettingsAction} submitLabel="Salvar">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome da loja *">
              <TextInput name="storeName" required maxLength={80} defaultValue={settings.storeName} />
            </Field>
            <Field label="WhatsApp da loja *" hint="Com DDD. Ex.: (41) 99999-9999.">
              <TextInput name="whatsappNumber" type="tel" required maxLength={20} defaultValue={formatPhone(settings.whatsappNumber)} />
            </Field>
            <Field label="Aviso no rodapé da página do cliente" className="sm:col-span-2" hint="Ex.: Atendimento de segunda a sábado, das 8h às 18h.">
              <TextInput name="footerNote" maxLength={200} defaultValue={settings.footerNote ?? ""} />
            </Field>
          </div>
        </ActionForm>
      </Card>

      <Card title="Alterar minha senha" description={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres. As outras sessões abertas serão encerradas.`}>
        <ActionForm action={changePasswordAction} submitLabel="Alterar senha" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Senha atual">
              <TextInput name="currentPassword" type="password" autoComplete="current-password" required />
            </Field>
            <Field label="Nova senha">
              <TextInput name="newPassword" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
            </Field>
            <Field label="Confirmar nova senha">
              <TextInput name="confirmPassword" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
            </Field>
          </div>
        </ActionForm>
      </Card>

      <Card title="Administradores">
        <ul className="mb-5 divide-y divide-creme-escuro">
          {admins.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-bold">{a.name}</span> <span className="text-sm text-tinta/60">{a.email}</span>
                {a.id === me.id && <span className="ml-2 text-xs font-bold text-folha-700">(você)</span>}
              </span>
              <span className="flex items-center gap-2">
                <ActiveBadge active={a.active} />
                {a.id !== me.id && (
                  <form action={toggleAdminAction.bind(null, a.id)}>
                    <button className="rounded-lg px-2 py-1 text-sm font-bold text-folha-700 hover:bg-folha-50">{a.active ? "Desativar" : "Ativar"}</button>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
        <h3 className="mb-2 font-bold">Novo administrador</h3>
        <ActionForm action={createAdminAction} submitLabel="Cadastrar administrador" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nome"><TextInput name="name" required maxLength={80} /></Field>
            <Field label="E-mail"><TextInput name="email" type="email" required maxLength={120} autoComplete="off" /></Field>
            <Field label="Senha inicial"><TextInput name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" /></Field>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
