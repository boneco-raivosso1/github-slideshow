import type { ReactNode } from "react";

const tones = {
  verde: "bg-folha-100 text-folha-800",
  laranja: "bg-abobora-100 text-abobora-700",
  amarelo: "bg-milho-100 text-abobora-700",
  vermelho: "bg-tomate-100 text-tomate-600",
  cinza: "bg-creme-escuro text-tinta/70",
};

export function Badge({ tone = "cinza", children, className = "" }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
