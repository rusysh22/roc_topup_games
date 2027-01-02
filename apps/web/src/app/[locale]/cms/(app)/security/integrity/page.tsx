import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader, Panel } from "@/components/cms/page";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { getIntegrityStatus } from "@/server/cms/security";

import { checkIntegrityAction } from "../actions";
import { CheckButton } from "../check-button";

export const dynamic = "force-dynamic";

/** Keutuhan data (D-076): hasil pencocokan segel dan angka, otomatis tiap hari atau manual. */
export default async function IntegrityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "security.view");
  if (!actor) return <Forbidden locale={locale} />;

  const t = createTranslator(locale);
  const { checks, issues, invoices, sources } = await getIntegrityStatus(actor);
  const last = checks[0];
  const int = (n: number) => formatInteger(n, locale);

  return (
    <CmsPage className="space-y-5">
      <PageHeader
        title={t("cms.items.securityIntegrity")}
        intro={t("cms.intro.securityIntegrity")}
        badge={
          last ? (
            <CodeLabel domain="integrityResult" code={last.ok ? "ok" : "broken"} locale={locale} />
          ) : null
        }
        actions={
          <CheckButton
            action={checkIntegrityAction.bind(null, locale)}
            labels={{
              check: t("cms.security.checkNow"),
              checking: t("cms.security.checking"),
              failed: t("cms.security.checkFailed"),
            }}
          />
        }
      />

      <p
        data-testid="integrity-result"
        className={cx(
          "border bg-carbon p-4 text-[14px]",
          last && !last.ok ? "border-peach text-peach" : "border-steel",
        )}
      >
        {!last
          ? t("cms.security.noChecks")
          : last.ok
            ? t("cms.security.resultOk")
            : t("cms.security.resultBroken", { count: int(last.issueCount) })}
      </p>

      {last && !last.ok ? (
        <Panel
          title={t("cms.security.issues")}
          intro={t("cms.security.issuesLimit", {
            shown: int(issues.length),
            total: int(last.issueCount),
          })}
        >
          <DataTable
            label={t("cms.security.issues")}
            rows={issues.map((issue, i) => ({ ...issue, i }))}
            rowKey={(r) => String(r.i)}
            empty={t("cms.security.noIssues")}
            columns={[
              {
                key: "kind",
                label: t("cms.security.colIssue"),
                cell: (r) => <CodeLabel domain="integrityIssue" code={r.kind} locale={locale} />,
              },
              {
                key: "source",
                label: t("cms.security.colSource"),
                cell: (r) => codeLabel("sealSource", r.source, locale),
              },
              {
                key: "id",
                label: t("cms.security.colRecord"),
                cell: (r) => {
                  const invoice = r.source === "Order" ? invoices.get(r.rowId) : undefined;
                  return invoice ? (
                    <Link
                      href={localePath(locale, `/cms/orders/${r.rowId}`)}
                      className="font-mono text-[13px] font-semibold hover:text-volt"
                    >
                      {invoice}
                    </Link>
                  ) : (
                    <span className="font-mono text-[12px] text-fog">{r.rowId}</span>
                  );
                },
              },
            ]}
          />
        </Panel>
      ) : null}

      <Panel title={t("cms.security.sealed")} intro={t("cms.security.sealedIntro")}>
        <DataTable
          label={t("cms.security.sealed")}
          rows={sources}
          rowKey={(r) => r.source}
          empty="—"
          columns={[
            {
              key: "source",
              label: t("cms.security.colSource"),
              cell: (r) => codeLabel("sealSource", r.source, locale),
            },
            {
              key: "count",
              label: t("cms.security.colRows"),
              align: "right",
              cell: (r) => int(r.count),
            },
            {
              key: "last",
              label: t("cms.security.colLastSealed"),
              cell: (r) => (r.lastSealed ? formatDateTimeWib(r.lastSealed) : "—"),
            },
          ]}
        />
      </Panel>

      <Panel title={t("cms.security.history")}>
        <DataTable
          label={t("cms.security.history")}
          rows={checks}
          rowKey={(r) => r.id}
          empty={t("cms.security.noChecks")}
          columns={[
            {
              key: "time",
              label: t("cms.security.colTime"),
              cell: (r) => formatDateTimeWib(r.finishedAt),
            },
            {
              key: "result",
              label: t("cms.security.colResult"),
              cell: (r) => (
                <CodeLabel domain="integrityResult" code={r.ok ? "ok" : "broken"} locale={locale} />
              ),
            },
            {
              key: "scanned",
              label: t("cms.security.colScanned"),
              align: "right",
              cell: (r) => int(r.scanned),
            },
            {
              key: "issues",
              label: t("cms.security.colIssues"),
              align: "right",
              cell: (r) => int(r.issueCount),
            },
            {
              key: "actor",
              label: t("cms.security.colBy"),
              cell: (r) => codeLabel("trailActor", r.actor.split(":")[0]!, locale),
            },
          ]}
        />
      </Panel>
    </CmsPage>
  );
}
