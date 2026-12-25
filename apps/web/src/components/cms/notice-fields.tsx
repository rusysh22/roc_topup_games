"use client";

import { useEffect, useRef, useState } from "react";

import { createTranslator } from "@/i18n";
import { cx } from "@/lib/cx";

import { BilingualInput, ImageInput, Toggle } from "./fields";
import { FormSection, useFormCtx } from "./form-page";

export type NoticeValues = {
  noticeActive: boolean;
  noticeTitleId: string;
  noticeTitleEn: string;
  noticeId: string;
  noticeEn: string;
  noticeImageUrl?: string;
};

type Live = { active: boolean; title: string; body: string; image?: string };

/**
 * Isian pop up info (D-041) untuk Kategori & Grup nominal: satu sakelar, judul, teks, gambar
 * opsional, plus PRATINJAU langsung di sebelahnya. Admin langsung melihat tampilan pop up
 * persis seperti di toko tanpa perlu menyimpan atau membuka halaman toko.
 */
export function NoticeFields({
  title,
  intro,
  values,
}: {
  title: string;
  intro: string;
  values: NoticeValues;
}) {
  const { locale, editing } = useFormCtx();
  const t = createTranslator(locale);
  const ref = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState<"id" | "en">("id");
  const [live, setLive] = useState<Live>({
    active: values.noticeActive,
    title: values.noticeTitleId,
    body: values.noticeId,
    image: values.noticeImageUrl,
  });

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let objectUrl: string | undefined;
    const read = () => {
      const get = (name: string) =>
        (form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null)?.value ??
        "";
      const checked = (name: string) =>
        Boolean((form.elements.namedItem(name) as HTMLInputElement | null)?.checked);
      const file = (form.elements.namedItem("noticeImage") as HTMLInputElement | null)?.files?.[0];
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = file ? URL.createObjectURL(file) : undefined;
      const titleId = get("noticeTitleId");
      const bodyId = get("noticeId");
      setLive({
        active: checked("noticeActive"),
        title: lang === "en" ? get("noticeTitleEn") || titleId : titleId,
        body: lang === "en" ? get("noticeEn") || bodyId : bodyId,
        image: objectUrl ?? (checked("noticeImageRemove") ? undefined : values.noticeImageUrl),
      });
    };
    read();
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    form.addEventListener("reset", () => window.setTimeout(read, 0));
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [lang, values.noticeImageUrl]);

  const paragraphs = live.body.split(/\n+/).filter((p) => p.trim());
  return (
    <FormSection title={title} intro={intro}>
      <div ref={ref} className="contents">
        <Toggle field="notice.active" name="noticeActive" defaultChecked={values.noticeActive} />
        <BilingualInput
          field="notice.title"
          names={["noticeTitleId", "noticeTitleEn"]}
          values={[values.noticeTitleId, values.noticeTitleEn]}
          maxLength={80}
        />
        <BilingualInput
          field="notice.body"
          names={["noticeId", "noticeEn"]}
          values={[values.noticeId, values.noticeEn]}
          multiline
          maxLength={1200}
        />
        <ImageInput
          field="notice.image"
          name="noticeImage"
          currentUrl={values.noticeImageUrl}
          aspect="aspect-video"
        />
        {values.noticeImageUrl && editing ? (
          <label className="flex items-center gap-2 text-[13px] text-fog">
            <input type="checkbox" name="noticeImageRemove" className="size-4 accent-volt" />
            {t("cms.notice.removeImage")}
          </label>
        ) : null}
        <div className="col-span-full">
          <div className="mb-2 flex items-center gap-3">
            <span className="text-[13px] font-semibold">{t("cms.notice.preview")}</span>
            <span className="flex">
              {(["id", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className={cx(
                    "-ml-px h-6 border border-steel px-2 text-[11px] font-bold uppercase",
                    lang === code ? "border-bone text-bone" : "text-fog hover:text-bone",
                  )}
                >
                  {code}
                </button>
              ))}
            </span>
            <span
              className={cx("ml-auto text-[12px]", live.active ? "text-volt" : "text-fog")}
              data-testid="notice-preview-state"
            >
              {live.active ? t("cms.notice.liveOn") : t("cms.notice.liveOff")}
            </span>
          </div>
          <div className="grid place-items-center border border-dashed border-steel bg-void p-6">
            <div
              className={cx(
                "w-full max-w-[420px] border border-steel bg-carbon",
                !live.active && "opacity-60",
              )}
              data-testid="notice-preview"
            >
              {live.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal / media CMS
                <img src={live.image} alt="" className="block max-h-56 w-full object-contain" />
              ) : null}
              <div className="p-5">
                <p className="text-[18px] leading-6 font-semibold">
                  {live.title || t("cms.notice.untitled")}
                </p>
                <div className="mt-3 space-y-2 text-[14px] leading-[22px] text-fog">
                  {paragraphs.length > 0 ? (
                    paragraphs.map((p, i) => <p key={i}>{p}</p>)
                  ) : (
                    <p>{t("cms.notice.empty")}</p>
                  )}
                </div>
                <div className="mt-5 flex justify-end">
                  <span className="chamfer-btn bg-volt px-4 py-2 text-[14px] font-semibold text-volt-ink">
                    {t("categoryNotice.ok")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </FormSection>
  );
}
