"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  issueApiKeyAction,
  revokeApiKeyAction,
  saveApiSettingsAction,
} from "@/app/[locale]/(store)/account/reseller/api-actions";
import { Button } from "@/components/ui/button";
import { CodeBadge } from "@/components/ui/code-badge";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { formatDateTimeShortWib } from "@/lib/format";

import { Panel, SectionHeader } from "./parts";

export type ResellerApiKeyView = {
  keyPrefix: string;
  ipWhitelist: string[];
  callbackUrl: string;
  lastUsedAt: string | null;
  createdAt: string;
} | null;

/**
 * API reseller (OI-21, D-042): kunci API (tampil sekali), whitelist IP, URL callback, dan
 * dokumentasi singkat endpoint. Hanya untuk akun tier Reseller.
 */
export function ResellerApiPanel({
  locale,
  apiKey,
  baseUrl,
}: {
  locale: Locale;
  apiKey: ResellerApiKeyView;
  baseUrl: string;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fresh, setFresh] = useState<{ key: string; secret: string } | null>(null);
  const [confirm, setConfirm] = useState<"regen" | "revoke" | null>(null);
  const [error, setError] = useState("");

  function issue() {
    setConfirm(null);
    startTransition(async () => {
      const res = await issueApiKeyAction(locale);
      if (!res.ok) {
        toast({ tone: "error", title: t(res.error as MessageKey) });
        return;
      }
      setFresh({ key: res.key ?? "", secret: res.callbackSecret ?? "" });
      router.refresh();
    });
  }

  const api = `${baseUrl}/api/v1/reseller`;
  const endpoints: [string, string, MessageKey][] = [
    ["GET", "/balance", "resellerApi.docs.balance"],
    ["GET", "/products?game={slug}", "resellerApi.docs.products"],
    ["POST", "/orders", "resellerApi.docs.createOrder"],
    ["GET", "/orders/{ref_id}", "resellerApi.docs.orderStatus"],
  ];
  const curl = `curl -X POST ${api}/orders \\
  -H "Authorization: Bearer rdk_..." \\
  -H "Content-Type: application/json" \\
  -d '{"ref_id":"TRX-1001","game":"mobile-legends","sku":"ML-86","account":{"userId":"12345678","zoneId":"1234"}}'`;

  return (
    <Panel labelledBy="rsl-api">
      <SectionHeader id="rsl-api" title={t("resellerApi.title")} />
      <p className="-mt-2 mb-4 text-[13px] leading-5 text-fog">{t("resellerApi.intro")}</p>

      {fresh ? (
        <div
          role="status"
          className="mb-5 flex flex-col gap-3 border border-volt bg-volt-tint p-4"
          data-testid="api-key-fresh"
        >
          <p className="text-[14px] font-medium text-volt">{t("resellerApi.showOnce")}</p>
          <CodeBadge code={fresh.key} label={t("resellerApi.key")} locale={locale} />
          <CodeBadge code={fresh.secret} label={t("resellerApi.callbackSecret")} locale={locale} />
        </div>
      ) : null}

      {apiKey ? (
        <>
          <dl className="grid gap-x-6 gap-y-2 text-[14px] min-[601px]:grid-cols-[180px_1fr]">
            <dt className="text-fog">{t("resellerApi.key")}</dt>
            <dd className="t-mono" data-testid="api-key-prefix">
              {apiKey.keyPrefix}••••••••
            </dd>
            <dt className="text-fog">{t("resellerApi.created")}</dt>
            <dd>{formatDateTimeShortWib(new Date(apiKey.createdAt), locale)}</dd>
            <dt className="text-fog">{t("resellerApi.lastUsed")}</dt>
            <dd>
              {apiKey.lastUsedAt
                ? formatDateTimeShortWib(new Date(apiKey.lastUsedAt), locale)
                : t("resellerApi.never")}
            </dd>
          </dl>

          <form
            className="mt-5 grid gap-4"
            noValidate
            action={(form) =>
              startTransition(async () => {
                const res = await saveApiSettingsAction(locale, form);
                if (!res.ok) {
                  setError(t(res.error as MessageKey));
                  return;
                }
                setError("");
                toast({ tone: "success", title: t("resellerApi.saved") });
              })
            }
          >
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              {t("resellerApi.ips")}
              <textarea
                name="ips"
                rows={2}
                defaultValue={apiKey.ipWhitelist.join("\n")}
                placeholder="203.0.113.10"
                className="t-mono border border-steel bg-graphite px-3 py-2 text-[14px] font-normal outline-none focus:border-bone"
              />
              <span className="font-normal text-fog">{t("resellerApi.ipsHint")}</span>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              {t("resellerApi.callbackUrl")}
              <input
                name="callbackUrl"
                type="url"
                defaultValue={apiKey.callbackUrl}
                placeholder="https://example.com/rd-callback"
                className="t-mono h-11 border border-steel bg-graphite px-3 text-[14px] font-normal outline-none focus:border-bone"
              />
              <span className="font-normal text-fog">{t("resellerApi.callbackHint")}</span>
            </label>
            {error ? (
              <p role="alert" className="text-[13px] text-peach">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                size="sm"
                loading={pending}
                loadingLabel={t("common.processing")}
              >
                {t("resellerApi.save")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirm("regen")}
              >
                {t("resellerApi.regenerate")}
              </Button>
              <Button type="button" variant="danger" size="sm" onClick={() => setConfirm("revoke")}>
                {t("resellerApi.revoke")}
              </Button>
            </div>
          </form>
        </>
      ) : (
        <Button
          icon={<KeyRound size={16} aria-hidden="true" />}
          onClick={issue}
          loading={pending}
          loadingLabel={t("common.processing")}
          data-testid="api-key-create"
        >
          {t("resellerApi.create")}
        </Button>
      )}

      <div className="mt-6 border-t border-steel pt-5">
        <h3 className="t-h3">{t("resellerApi.docs.title")}</h3>
        <p className="mt-1 text-[13px] leading-5 text-fog">
          {t("resellerApi.docs.auth", { base: api })}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <tbody>
              {endpoints.map(([method, path, desc]) => (
                <tr key={path} className="border-b border-steel">
                  <td className="t-mono py-2 pr-3 font-semibold text-volt">{method}</td>
                  <td className="t-mono py-2 pr-3">{path}</td>
                  <td className="py-2 text-fog">{t(desc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <pre className="t-mono mt-3 overflow-x-auto border border-steel bg-graphite p-3 text-[12px] leading-5">
          {curl}
        </pre>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] leading-5 text-fog">
          <li>{t("resellerApi.docs.idempotent")}</li>
          <li>{t("resellerApi.docs.callback")}</li>
          <li>{t("resellerApi.docs.limits")}</li>
        </ul>
      </div>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === "revoke" ? t("resellerApi.revokeTitle") : t("resellerApi.regenTitle")}
        description={
          confirm === "revoke" ? t("resellerApi.revokeIntro") : t("resellerApi.regenIntro")
        }
        closeLabel={t("common.close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {t("checkout.confirm.back")}
            </Button>
            <Button
              variant="danger"
              loading={pending}
              onClick={() =>
                confirm === "revoke"
                  ? startTransition(async () => {
                      await revokeApiKeyAction(locale);
                      setConfirm(null);
                      setFresh(null);
                      router.refresh();
                    })
                  : issue()
              }
            >
              {confirm === "revoke" ? t("resellerApi.revoke") : t("resellerApi.regenerate")}
            </Button>
          </>
        }
      />
    </Panel>
  );
}
