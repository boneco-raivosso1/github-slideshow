"use client";

interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  unitLabel?: string;
}

/** Controle de quantidade com botões grandes (+ / −) e animação ao mudar. */
export function Stepper({ value, min, max, onChange, label, unitLabel }: StepperProps) {
  const btn =
    "flex h-12 w-12 items-center justify-center rounded-xl text-2xl font-extrabold transition active:scale-90 disabled:opacity-30 disabled:active:scale-100";
  return (
    <div className="flex items-center gap-1 rounded-2xl bg-creme-escuro p-1" role="group" aria-label={`Quantidade de ${label}`}>
      <button
        type="button"
        className={`${btn} bg-white text-tomate-600 shadow-sm`}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={`Diminuir ${label}`}
      >
        −
      </button>
      <span className="min-w-14 text-center leading-tight" aria-live="polite">
        <span key={value} className="inline-block animate-pop font-display text-2xl font-extrabold">
          {value}
        </span>
        {unitLabel && <span className="block text-[0.7rem] font-semibold text-tinta/60">{unitLabel}</span>}
      </span>
      <button
        type="button"
        className={`${btn} bg-folha-600 text-white shadow-sm`}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Aumentar ${label}`}
      >
        +
      </button>
    </div>
  );
}
