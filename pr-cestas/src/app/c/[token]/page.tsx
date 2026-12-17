import type { Metadata } from "next";
import { Customizer } from "@/components/customizer/Customizer";
import { LinkUnavailable } from "@/components/customizer/LinkUnavailable";
import { loadBasketView } from "@/lib/services/catalog";
import { getStoreSettings } from "@/lib/services/settings";
import { LINK_STATUS_MESSAGES, resolveShareLink } from "@/lib/services/share-links";
import { KIT_TYPE_LABELS } from "@/lib/whatsapp";

// Sempre consultar o banco: links podem ser desativados a qualquer momento.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Personalize sua cesta" };

function maskPhone(digits: string): string {
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length < 8) return "";
  return `(${local.slice(0, 2)}) ${local.slice(2, 3)}****-${local.slice(-4)}`;
}

export default async function CustomizePage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const [resolved, settings] = await Promise.all([resolveShareLink(token), getStoreSettings()]);

  if (resolved.status !== "ok") {
    return <LinkUnavailable token={token} message={LINK_STATUS_MESSAGES[resolved.status]} storeName={settings.storeName} />;
  }

  const view = await loadBasketView(resolved.link.basketId);
  if (!view || view.context.lines.length === 0) {
    return <LinkUnavailable token={token} message={LINK_STATUS_MESSAGES.basket_inactive} storeName={settings.storeName} />;
  }

  return (
    <Customizer
      token={token}
      storeName={settings.storeName}
      footerNote={settings.footerNote}
      basket={{ name: view.name, description: view.description, kitLabel: KIT_TYPE_LABELS[view.kitType] }}
      context={view.context}
      linkCustomerName={resolved.link.customerName}
      linkPhoneMasked={resolved.link.customerPhone ? maskPhone(resolved.link.customerPhone) : null}
    />
  );
}
