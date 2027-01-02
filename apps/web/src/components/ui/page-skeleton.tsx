import { Skeleton } from "@/components/ui/skeleton";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import type { ReactNode } from "react";

/**
 * Pembungkus skeleton satu halaman (D-074): baru terlihat setelah 150ms (`.page-skeleton`) supaya
 * halaman yang cepat tidak berkedip, dan dibacakan sekali sebagai "Memuat…".
 */
export function PageSkeleton({
  locale,
  className,
  children,
}: {
  locale: Locale;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-testid="page-skeleton" className={cx("page-skeleton", className)}>
      <p role="status" className="sr-only">
        {createTranslator(locale)("common.loading")}
      </p>
      {children}
    </div>
  );
}

/** Ulangi blok yang sama `n` kali. */
export function times(n: number, render: (i: number) => ReactNode): ReactNode[] {
  return Array.from({ length: n }, (_, i) => render(i));
}

/** Baris daftar: kotak kecil, dua baris teks, nilai di kanan. */
export function SkeletonRows({ rows, className }: { rows: number; className?: string }) {
  return (
    <div className={className}>
      {times(rows, (i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-t border-steel py-3.5 first:border-t-0"
        >
          <Skeleton className="size-10 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5 max-[600px]:w-3/5" />
            <Skeleton className="h-3 w-1/4 max-[600px]:w-2/5" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}
