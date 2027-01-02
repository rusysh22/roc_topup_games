import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

import { inputCls } from "./control";
import { LabeledField } from "./page";

/** Filter rentang tanggal lewat URL (`?from=&to=`): laporan & analitik. */
export function DateRangeFilter({
  locale,
  from,
  to,
}: {
  locale: Locale;
  from: string;
  to: string;
}) {
  const t = createTranslator(locale);
  return (
    <form method="GET" className="flex flex-wrap items-end gap-3 border border-steel bg-carbon p-4">
      {(
        [
          ["from", from, t("cms.reports.fromDate")],
          ["to", to, t("cms.reports.toDate")],
        ] as const
      ).map(([name, value, label]) => (
        <LabeledField
          key={name}
          label={label}
          htmlFor={`rep-${name}`}
          className="w-[180px] max-[480px]:w-full"
        >
          <input
            id={`rep-${name}`}
            name={name}
            type="date"
            defaultValue={value}
            className={inputCls(false, "h-11")}
          />
        </LabeledField>
      ))}
      <button type="submit" className={buttonClasses({ className: "max-[480px]:w-full" })}>
        {t("cms.reports.applyFilter")}
      </button>
    </form>
  );
}
