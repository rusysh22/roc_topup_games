import type { ReactNode } from "react";

/**
 * Kolom form halaman auth. Bingkai (border, panel visual kiri, Container) ada di
 * `app/[locale]/(store)/auth/layout.tsx`; komponen ini hanya isi kanan: garis aksen volt,
 * judul t-h1, intro fog, form, lalu catatan kaki dipisah garis steel.
 */
export function AuthCard({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="flex h-full flex-col p-5 min-[601px]:p-9">
      <span aria-hidden="true" className="block h-[3px] w-10 bg-volt" />
      <h1 className="t-h1 mt-4">{title}</h1>
      {intro ? <p className="mt-2 text-[14px] text-fog">{intro}</p> : null}
      <div className="mt-7">{children}</div>
      {footer ? (
        <div className="mt-auto pt-8">
          <div className="border-t border-steel pt-4 text-[13px] text-fog">{footer}</div>
        </div>
      ) : null}
    </section>
  );
}
