import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { Field, TextInput } from "@/components/admin/fields";
import { Logo } from "@/components/brand/Logo";
import { getCurrentAdmin } from "@/lib/auth/session";
import { loginAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar no painel" };

export default async function LoginPage() {
  // Quem já está autenticado vai direto para o painel.
  if (await getCurrentAdmin()) redirect("/admin");

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="font-display text-2xl font-extrabold">Área administrativa</h1>
          <p className="mb-4 text-sm text-tinta/65">Entre com seu e-mail e senha.</p>
          <ActionForm action={loginAction} submitLabel="Entrar" pendingLabel="Entrando..." className="space-y-3">
            <Field label="E-mail">
              <TextInput name="email" type="email" autoComplete="username" required maxLength={120} />
            </Field>
            <Field label="Senha">
              <TextInput name="password" type="password" autoComplete="current-password" required maxLength={200} />
            </Field>
          </ActionForm>
        </div>
      </div>
    </main>
  );
}
