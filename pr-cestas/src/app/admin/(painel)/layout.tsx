import { AdminNav } from "@/components/admin/AdminNav";
import { Logo } from "@/components/brand/Logo";
import { requireAdmin } from "@/lib/auth/session";
import { logoutAction } from "../actions";

export const dynamic = "force-dynamic";

/** Layout protegido: requireAdmin() valida a sessão no banco antes de renderizar qualquer página do painel. */
export default async function PainelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-creme-escuro bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-tinta/70 sm:inline">Olá, {admin.name}</span>
            <form action={logoutAction}>
              <button type="submit" className="rounded-xl px-3 py-2 font-bold text-tomate-600 hover:bg-tomate-50">
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
        <aside className="lg:w-52 lg:shrink-0">
          <AdminNav />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
