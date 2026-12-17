import { Badge } from "@/components/ui/badge";

export const STATUS_LABELS = {
  CONFIRMED: "Confirmada na página",
  WHATSAPP_OPENED: "WhatsApp aberto",
  APPROVED: "Aprovada",
  CANCELED: "Cancelada",
} as const;

const TONES = { CONFIRMED: "amarelo", WHATSAPP_OPENED: "laranja", APPROVED: "verde", CANCELED: "vermelho" } as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABELS }) {
  return <Badge tone={TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "verde" : "cinza"}>{active ? "Ativo" : "Inativo"}</Badge>;
}
