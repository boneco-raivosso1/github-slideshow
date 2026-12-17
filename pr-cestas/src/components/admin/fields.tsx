import type { ComponentProps, ReactNode } from "react";

const inputClass =
  "w-full rounded-xl border-2 border-creme-escuro bg-white px-3 py-2.5 text-base outline-none transition focus:border-folha-500";

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-bold text-tinta">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-tinta/60">{hint}</span>}
    </label>
  );
}

export function TextInput(props: ComponentProps<"input">) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function TextArea(props: ComponentProps<"textarea">) {
  return <textarea rows={3} {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function Select({ children, ...props }: ComponentProps<"select">) {
  return (
    <select {...props} className={`${inputClass} ${props.className ?? ""}`}>
      {children}
    </select>
  );
}

export function Checkbox({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-creme/60 p-3">
      <input type="checkbox" {...props} className="mt-0.5 h-5 w-5 shrink-0 accent-folha-600" />
      <span>
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-xs text-tinta/60">{hint}</span>}
      </span>
    </label>
  );
}

export function Card({ title, description, children, actions }: { title?: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="font-display text-xl font-extrabold">{title}</h2>}
            {description && <p className="text-sm text-tinta/65">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-folha-800">{title}</h1>
        {description && <p className="text-tinta/65">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border-2 border-dashed border-creme-escuro p-6 text-center text-tinta/60">{children}</p>;
}
