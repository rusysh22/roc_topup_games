import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import { Container } from "@/components/layout/container";
import { OrderView, type QrMatrix } from "@/components/store/order/order-view";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { sandboxMode } from "@/server/sandbox";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string; invoice: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, invoice } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  return {
    title: t("order.metaTitle", { invoice }),
    robots: { index: false, follow: false },
  };
}

function buildQrMatrix(text: string): QrMatrix | null {
  if (!text) return null;
  try {
    const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
    return { size: qr.modules.size, data: Array.from(qr.modules.data) };
  } catch {
    return null;
  }
}

export default async function OrderPage({ params, searchParams }: Props) {
  const { locale, invoice } = await params;
  if (!isLocale(locale)) notFound();
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : "";
  const order = await getPublicOrderByInvoiceAndToken(invoice, token);
  if (!order) notFound();

  const qrMatrix = order.payment?.qrString ? buildQrMatrix(order.payment.qrString) : null;
  const sandboxFulfillAllowed = process.env.NODE_ENV !== "production";
  const sandboxSimAllowed = sandboxFulfillAllowed || sandboxMode();

  return (
    <main className="pb-16">
      <Container>
        <OrderView
          initialOrder={order}
          token={token}
          locale={locale}
          qrMatrix={qrMatrix}
          sandboxSimAllowed={sandboxSimAllowed}
          sandboxFulfillAllowed={sandboxFulfillAllowed}
        />
      </Container>
    </main>
  );
}
