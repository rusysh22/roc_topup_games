import { cx } from "@/lib/cx";
import { createTranslator, type Locale } from "@/i18n";
import { contentLocale } from "@/i18n/config";
import type { ImageGuide } from "@/i18n/image-guide";

const box = ([left, top, width, height]: readonly [number, number, number, number]) => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
});

/** Isi tombol "i" pada unggahan gambar: ukuran terbaik, tempat tampil, dan sketsa letak objek. */
export function ImageGuidePanel({ guide, locale }: { guide: ImageGuide; locale: Locale }) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  const rows = [
    {
      key: "size",
      label: t("cms.imageGuide.size"),
      text: t("cms.imageGuide.sizeValue", {
        width: guide.width,
        height: guide.height,
        ratio: guide.ratio,
      }),
    },
    { key: "shown", label: t("cms.imageGuide.shown"), text: guide.shown[lang] },
    { key: "position", label: t("cms.imageGuide.position"), text: guide.position[lang] },
    { key: "tips", label: t("cms.imageGuide.tips"), text: guide.tips[lang] },
  ];
  return (
    <div className="mt-2 flex flex-wrap items-start gap-4" data-testid="image-guide">
      <div className="flex-none">
        <div
          aria-hidden="true"
          className={cx(
            "relative border border-ash bg-carbon",
            guide.height > guide.width ? "w-24" : guide.height === guide.width ? "w-28" : "w-44",
          )}
          style={{ aspectRatio: `${guide.width} / ${guide.height}` }}
        >
          {guide.covered ? (
            <span className="absolute bg-peach/35" style={box(guide.covered)} />
          ) : null}
          <span
            className="absolute border border-dashed border-success bg-success/20"
            style={box(guide.subject)}
          />
        </div>
        <ul className="mt-2 space-y-1">
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-3 flex-none border border-dashed border-success bg-success/20"
            />
            {t("cms.imageGuide.subjectArea")}
          </li>
          {guide.covered ? (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-3 flex-none bg-peach/35" />
              {t("cms.imageGuide.coveredArea")}
            </li>
          ) : null}
        </ul>
      </div>
      <dl className="min-w-[200px] flex-1 space-y-2">
        {rows.map((r) => (
          <div key={r.key}>
            <dt className="font-semibold text-bone">{r.label}</dt>
            <dd>{r.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
