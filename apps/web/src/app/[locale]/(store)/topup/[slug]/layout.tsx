import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { isProductLive } from "@/server/catalog/product";

/**
 * Cek keberadaan game di luar batas `loading.tsx` (D-074): begitu skeleton terkirim, status
 * HTTP sudah 200, jadi 404 untuk mesin pencari harus diputuskan di sini.
 */
export default async function TopupLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await isProductLive(slug))) notFound();
  return children;
}
