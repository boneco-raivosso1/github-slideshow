import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { getStoreSettings } from "@/lib/services/settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getStoreSettings();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="toldo text-white">
        <div className="mx-auto max-w-2xl px-4 py-3">
          <Logo tone="claro" storeName={settings.storeName} />
        </div>
      </header>
      <div className="toldo-borda" aria-hidden="true" />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <p className="text-sm font-bold uppercase tracking-wide text-abobora-600">Cestas personalizadas</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold leading-tight text-folha-800">
            Sua cesta, do seu jeito.
          </h1>
          <p className="mt-3 text-lg text-tinta/75">
            Troque produtos, ajuste quantidades e envie tudo para a {settings.storeName} pelo WhatsApp.
          </p>
          <ol className="mt-6 space-y-3">
            {[
              ["📩", "Abra o link que você recebeu pelo WhatsApp."],
              ["🧺", "Ajuste os produtos da sua cesta."],
              ["📲", "Confira e envie o resumo para a loja."],
            ].map(([icon, text]) => (
              <li key={text} className="flex items-center gap-3 rounded-2xl bg-creme p-3 font-semibold">
                <span className="text-2xl" aria-hidden="true">{icon}</span>
                {text}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-tinta/60">
            Ainda não recebeu seu link? Fale com a gente pelo WhatsApp.
          </p>
        </section>
      </main>
      <footer className="pb-6 text-center text-xs text-tinta/50">
        <Link href="/admin" className="underline-offset-2 hover:underline">
          Área administrativa
        </Link>
      </footer>
    </div>
  );
}
