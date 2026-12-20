import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import type { Locale } from "@/i18n/config";
import { getPublicPage } from "@/server/content/service";

export async function StaticPageView({ slug, locale }: { slug: string; locale: Locale }) {
  const page = await getPublicPage(slug);
  if (!page) notFound();

  const title = locale === "en" && page.titleEn ? page.titleEn : page.titleId;
  const body = locale === "en" && page.bodyEn ? page.bodyEn : page.bodyId;

  return (
    <main className="py-10">
      <Container>
        <article className="max-w-3xl">
          <h1 className="t-h1">{title}</h1>
          <div className="mt-6 space-y-4 border-t border-steel pt-6 text-[15px] leading-7 text-fog">
            {body
              .split(/\n+/)
              .filter(Boolean)
              .map((para, idx) => (
                <p key={idx} className="text-bone">
                  {para}
                </p>
              ))}
          </div>
        </article>
      </Container>
    </main>
  );
}
