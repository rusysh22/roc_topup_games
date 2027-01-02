import { Container } from "@/components/layout/container";
import { PageSkeleton, SkeletonRows, times } from "@/components/ui/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import type { Locale } from "@/i18n/config";

/**
 * Skeleton halaman toko (D-074). Grid, rasio, dan jarak disalin dari halaman aslinya supaya isi
 * tidak melompat saat datang: ubah keduanya bersamaan.
 */

/** `GameCard` × 12, kolom sama dengan GamesDirectory & hasil pencarian. */
function GameGridSkeleton({ className }: { className: string }) {
  return (
    <div
      className={`${className} grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3 max-[600px]:gap-2.5`}
    >
      {times(12, (i) => (
        <div key={i}>
          <Skeleton className="chamfer-cover aspect-[3/4]" />
          <Skeleton className="mt-2.5 h-5 w-4/5 max-[600px]:mt-2 max-[600px]:h-[18px]" />
          <Skeleton className="mt-1.5 h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function TitleSkeleton() {
  return (
    <>
      <Skeleton className="h-9 w-72 max-w-full max-[600px]:h-[30px]" />
      <Skeleton className="mt-2 h-5 w-96 max-w-full" />
    </>
  );
}

export function GamesSkeleton({ locale }: { locale: Locale }) {
  return (
    <main className="py-10">
      <Container>
        <PageSkeleton locale={locale}>
          <TitleSkeleton />
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-steel pb-3">
            <div className="flex flex-wrap gap-2">
              {times(4, (i) => (
                <Skeleton key={i} className="h-9 w-24" />
              ))}
            </div>
            <Skeleton className="h-8 w-56" />
          </div>
          <Skeleton className="mt-4 h-5 w-40" />
          <GameGridSkeleton className="mt-4" />
        </PageSkeleton>
      </Container>
    </main>
  );
}

export function SearchSkeleton({ locale }: { locale: Locale }) {
  return (
    <main className="py-10">
      <Container>
        <PageSkeleton locale={locale}>
          <TitleSkeleton />
          <GameGridSkeleton className="mt-6" />
        </PageSkeleton>
      </Container>
    </main>
  );
}

function StepHeadSkeleton() {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Skeleton className="size-7" />
      <Skeleton className="h-6 w-44" />
      <Skeleton className="ml-auto size-7" />
    </div>
  );
}

const STEP = "border-l-2 border-steel pt-1 pb-7 pl-6 max-[600px]:pl-4";

/** Halaman game: sampul + judul, isian ID, kartu nominal, metode bayar, ringkasan. */
export function TopupSkeleton({ locale }: { locale: Locale }) {
  return (
    <main className="pb-16">
      <Container>
        <PageSkeleton locale={locale}>
          <div className="mt-4 flex items-end gap-5 border border-steel px-5 pt-16 pb-5 max-[600px]:items-center max-[600px]:gap-4 max-[600px]:p-4">
            <Skeleton className="chamfer-cover aspect-[3/4] w-24 flex-none max-[600px]:w-20" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-9 w-64 max-w-full max-[600px]:h-[30px]" />
              <Skeleton className="mt-1.5 h-5 w-96 max-w-full" />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-[minmax(0,8fr)_minmax(0,4fr)] items-start gap-6 max-[960px]:grid-cols-1">
            <div>
              <div className={STEP}>
                <StepHeadSkeleton />
                <div className="grid grid-cols-2 gap-4 max-[600px]:grid-cols-1">
                  <Skeleton className="h-[72px]" />
                  <Skeleton className="h-[72px]" />
                </div>
              </div>
              <div className={STEP}>
                <StepHeadSkeleton />
                <div className="mb-5 flex gap-2">
                  <Skeleton className="h-16 w-[170px]" />
                  <Skeleton className="h-16 w-[170px]" />
                </div>
                <div className="@container">
                  <div className="grid grid-cols-2 gap-2.5 @[480px]:grid-cols-3 @[640px]:grid-cols-4">
                    {times(8, (i) => (
                      <Skeleton key={i} className="h-[196px]" />
                    ))}
                  </div>
                </div>
              </div>
              <div className={STEP}>
                <StepHeadSkeleton />
                <div className="space-y-2.5">
                  {times(4, (i) => (
                    <Skeleton key={i} className="h-14" />
                  ))}
                </div>
              </div>
            </div>
            <div className="border border-steel bg-carbon p-5 max-[960px]:hidden">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="mt-5 h-14" />
              <Skeleton className="mt-5 h-4" />
              <Skeleton className="mt-3 h-4" />
              <Skeleton className="mt-6 h-8 w-1/2" />
              <Skeleton className="mt-5 h-12" />
            </div>
          </div>
        </PageSkeleton>
      </Container>
    </main>
  );
}

const ACCOUNT_BOX = "border border-steel bg-carbon p-5 max-[600px]:p-4";

/** Isi `/account/*` saja: menu akun di sampingnya berasal dari layout dan tetap diam. */
export function AccountSkeleton({
  locale,
  variant,
}: {
  locale: Locale;
  variant: "overview" | "orders" | "ledger";
}) {
  return (
    <PageSkeleton
      locale={locale}
      className={variant === "orders" ? "space-y-4" : "flex flex-col gap-6"}
    >
      <Skeleton className="h-9 w-56 max-w-full" />
      {variant === "overview" ? (
        <div className="grid grid-cols-2 gap-4 max-[600px]:gap-2.5 min-[721px]:grid-cols-3">
          <Skeleton className="h-[150px] max-[720px]:col-span-2" />
          <Skeleton className="h-[150px]" />
          <Skeleton className="h-[150px]" />
          <Skeleton className="col-span-full h-[78px]" />
        </div>
      ) : null}
      {variant === "orders" ? (
        <>
          <div className="grid grid-cols-4 gap-px max-[1180px]:grid-cols-2">
            {times(4, (i) => (
              <Skeleton key={i} className="h-[86px]" />
            ))}
          </div>
          <Skeleton className="h-[72px] max-[600px]:h-[130px]" />
          <Skeleton className="h-[62px] max-[600px]:h-[106px]" />
        </>
      ) : null}
      {variant === "ledger" ? <Skeleton className="h-[150px]" /> : null}
      <div className={ACCOUNT_BOX}>
        <Skeleton className="mb-3 h-6 w-44" />
        <SkeletonRows rows={6} />
      </div>
    </PageSkeleton>
  );
}
