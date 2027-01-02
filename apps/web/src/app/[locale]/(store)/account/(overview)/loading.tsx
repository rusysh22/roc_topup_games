import { locale as rootLocale } from "next/root-params";

import { AccountSkeleton } from "@/components/store/store-skeletons";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";

export default async function Loading() {
  const value = await rootLocale();
  return <AccountSkeleton locale={isLocale(value) ? value : DEFAULT_LOCALE} variant="overview" />;
}
