import { Lock } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

/** Status terlarang: peran tidak punya izin modul ini (server sudah menolak datanya). */
export function Forbidden({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <main className="px-6 py-10">
      <EmptyState icon={Lock} title={t("cms.errors.forbidden")} />
    </main>
  );
}
