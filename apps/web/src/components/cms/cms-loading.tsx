"use client";

import { usePathname } from "next/navigation";

import { PageSkeleton, times } from "@/components/ui/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { isLocale } from "@/i18n/config";

import { PAGE_CLS, StatGrid } from "./page";
import { cmsSkeletonKind } from "./skeleton-kind";

/**
 * Isi semua `loading.tsx` CMS. Satu komponen dipakai di tiap tingkat folder karena Next hanya
 * menampilkan loading dari folder yang isinya berganti; sidebar & bilah atas tetap diam.
 */
export default function CmsLoading() {
  const [, maybeLocale = "", ...rest] = (usePathname() ?? "").split("/");
  const locale = isLocale(maybeLocale) ? maybeLocale : "id";
  const kind = cmsSkeletonKind(`/${rest.join("/")}`);

  return (
    <main className={PAGE_CLS} data-skeleton={kind}>
      <PageSkeleton locale={locale} className={kind === "form" ? "max-w-[960px]" : undefined}>
        {kind === "form" ? <Skeleton className="mb-3 h-5 w-32" /> : null}
        <Skeleton className="h-9 w-64 max-w-full max-[600px]:h-[30px]" />
        <Skeleton className="mt-1.5 h-5 w-[420px] max-w-full" />

        {kind === "list" ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <Skeleton className="h-10 min-w-[200px] flex-1" />
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-10 w-24 max-[600px]:hidden" />
            </div>
            <div className="mt-4 border border-steel">
              <Skeleton className="h-10" />
              {times(10, (i) => (
                <div key={i} className="flex h-12 items-center gap-6 border-t border-steel px-3">
                  <Skeleton className="h-4 flex-[2]" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 flex-1 max-[600px]:hidden" />
                  <Skeleton className="h-4 flex-1 max-[960px]:hidden" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          </>
        ) : null}

        {kind === "report" ? (
          <div className="mt-6 space-y-6">
            <StatGrid>
              {times(4, (i) => (
                <Skeleton key={i} className="h-[104px]" />
              ))}
            </StatGrid>
            <Skeleton className="h-[280px]" />
            <Skeleton className="h-[220px]" />
          </div>
        ) : null}

        {kind === "form" ? (
          <div className="mt-6 space-y-5 border-t border-steel pt-6">
            {times(6, (i) => (
              <div key={i}>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-2 h-11" />
              </div>
            ))}
          </div>
        ) : null}
      </PageSkeleton>
    </main>
  );
}
