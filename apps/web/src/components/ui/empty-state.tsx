import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * EmptyState — 07 §7: ikon garis 32, satu kalimat, satu aksi. Tanpa ilustrasi kartun.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center border border-dashed border-steel px-6 py-10 text-center",
        className,
      )}
    >
      <Icon size={32} strokeWidth={1.5} className="text-fog" aria-hidden="true" />
      <p className="t-h3 mt-4">{title}</p>
      {description ? (
        <p className="mt-1 max-w-[44ch] text-[13px] leading-5 text-fog">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
