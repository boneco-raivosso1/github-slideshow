import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "accent" | "whatsapp" | "outline" | "ghost" | "danger" | "subtle";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

const base =
  "inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 select-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-folha-600 text-white shadow-sm hover:bg-folha-700",
  accent: "bg-abobora-500 text-white shadow-sm hover:bg-abobora-600",
  whatsapp: "bg-[#1fa855] text-white shadow-md hover:bg-[#178f47]",
  outline: "border-2 border-folha-600 text-folha-700 bg-white hover:bg-folha-50",
  ghost: "text-folha-700 hover:bg-folha-50",
  danger: "border-2 border-tomate-100 bg-white text-tomate-600 hover:bg-tomate-50",
  subtle: "bg-creme-escuro text-tinta hover:bg-folha-100",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-base",
  lg: "h-14 px-6 text-lg",
  xl: "min-h-16 px-6 py-3 text-lg sm:text-xl",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
