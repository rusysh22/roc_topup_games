import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { CmsShell } from "@/components/cms/cms-shell";
import { visibleModules } from "@/components/layout/modules";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { requireActor } from "@/server/cms-auth";
import { can } from "@/server/policy";
import { countOpenRefunds } from "@/server/refunds/service";

import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Kerangka CMS: wajib masuk; menu difilter izin peran di server. */
export default async function CmsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await requireActor(locale);
  const modules = visibleModules((p) => can(actor.role, p));
  const openRefunds = can(actor.role, "orders.view") ? await countOpenRefunds() : 0;

  return (
    <CmsShell
      locale={locale}
      actorName={actor.name}
      roleLabel={codeLabel("cmsRole", actor.role, locale)}
      allowedItems={modules.flatMap((m) => m.items.map((i) => i.id))}
      badges={{ ordersRefunds: openRefunds }}
      signOut={signOutAction.bind(null, locale)}
    >
      {children}
    </CmsShell>
  );
}
