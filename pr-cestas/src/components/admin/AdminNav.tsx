"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Início", icon: "🏠" },
  { href: "/admin/personalizacoes", label: "Pedidos", icon: "🧾" },
  { href: "/admin/cestas", label: "Cestas", icon: "🧺" },
  { href: "/admin/produtos", label: "Produtos", icon: "🥫" },
  { href: "/admin/substituicoes", label: "Trocas", icon: "⇄" },
  { href: "/admin/links", label: "Links", icon: "🔗" },
  { href: "/admin/configuracoes", label: "Ajustes", icon: "⚙" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu do painel" className="overflow-x-auto">
      <ul className="flex gap-1 lg:flex-col">
        {links.map((l) => {
          const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2.5 font-bold transition ${
                  active ? "bg-folha-600 text-white" : "text-tinta/75 hover:bg-folha-50"
                }`}
              >
                <span aria-hidden="true">{l.icon}</span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
