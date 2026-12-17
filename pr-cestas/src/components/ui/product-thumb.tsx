/* eslint-disable @next/next/no-img-element -- imagens vêm do banco (rota própria) ou de URLs cadastradas pelo administrador */

interface ProductThumbProps {
  name: string;
  icon?: string | null;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
  muted?: boolean;
}

const sizes = { sm: "h-10 w-10 text-2xl", md: "h-16 w-16 text-4xl", lg: "h-20 w-20 text-5xl" };

/** Imagem do produto ou, na falta dela, o ícone/emoji sobre fundo suave. */
export function ProductThumb({ name, icon, imageUrl, size = "md", muted = false }: ProductThumbProps) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-folha-50 to-milho-100 ${sizes[size]} ${muted ? "opacity-45 grayscale" : ""}`}
      aria-hidden="true"
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span>{icon || "🛒"}</span>
      )}
      <span className="sr-only">{name}</span>
    </span>
  );
}
