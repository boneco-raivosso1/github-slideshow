interface LogoProps {
  className?: string;
  /** "claro" para fundos escuros (texto branco). */
  tone?: "escuro" | "claro";
  showText?: boolean;
  storeName?: string;
}

/** Marca: selo redondo com folha + monograma PR, seguido do nome da loja. */
export function Logo({ className = "", tone = "escuro", showText = true, storeName = "PR Frutas e Verduras" }: LogoProps) {
  const [first, ...rest] = storeName.split(" ");
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-11 w-11 shrink-0" />
      {showText && (
        <span className="leading-none">
          <span className={`block font-display text-xl font-extrabold tracking-tight ${tone === "claro" ? "text-white" : "text-folha-700"}`}>
            {first}
          </span>
          <span className={`block text-[0.8rem] font-bold uppercase tracking-[0.12em] ${tone === "claro" ? "text-milho-300" : "text-abobora-600"}`}>
            {rest.join(" ")}
          </span>
        </span>
      )}
    </span>
  );
}

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="PR Frutas e Verduras">
      <circle cx="32" cy="32" r="31" fill="#fbf7ee" />
      <circle cx="32" cy="32" r="28" fill="#1f7d34" />
      <path d="M41 9c-7 1-12 6-12 13 6 0 11-5 12-13Z" fill="#7fd38a" />
      <path d="M30 22c1-4 4-7 8-9" stroke="#0f3a1a" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="44" cy="44" r="9" fill="#f28c28" />
      <path d="M44 35c1 2 3 3 5 3" stroke="#d9731a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <text x="25" y="44" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="17" fill="#ffffff">
        PR
      </text>
    </svg>
  );
}
