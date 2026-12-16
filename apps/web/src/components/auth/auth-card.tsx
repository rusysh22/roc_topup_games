import type { ReactNode } from "react";

import { Container } from "@/components/layout/container";

/**
 * Kartu halaman auth: satu kolom 440px di tengah, latar carbon + border steel (pola
 * login CMS, 07 §3). Judul t-h1 + intro fog. Mobile 390: lebar penuh dengan padding Container.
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
    <main>
      <Container className="flex justify-center py-8 min-[601px]:py-14">
        <div className="w-full max-w-[440px]">
          <section className="border border-steel bg-carbon p-5 min-[601px]:p-7">
            <h1 className="t-h1">{title}</h1>
            {intro ? <p className="mt-2 text-[14px] text-fog">{intro}</p> : null}
            <div className="mt-6">{children}</div>
          </section>
          {footer ? <div className="mt-4 text-center text-[13px] text-fog">{footer}</div> : null}
        </div>
      </Container>
    </main>
  );
}
