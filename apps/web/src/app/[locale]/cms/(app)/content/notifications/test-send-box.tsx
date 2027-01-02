"use client";

import { Send } from "lucide-react";
import { useActionState } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { inputCls } from "@/components/cms/control";
import { LabeledField } from "@/components/cms/page";
import { Button } from "@/components/ui/button";
import type { NotificationChannel } from "@/generated/prisma/enums";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

import { testNotificationAction, type TestSendState } from "./actions";

export function TestSendBox({
  templateId,
  channel,
  locale,
}: {
  templateId: string;
  channel: NotificationChannel;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const [state, formAction, pending] = useActionState<TestSendState, FormData>(
    testNotificationAction.bind(null, templateId, locale),
    {},
  );

  const defaultTarget =
    channel === "EMAIL" ? "uji@rusydani.demo" : channel === "WHATSAPP" ? "6281234567890" : "";

  return (
    <div className="mb-6 border-b border-steel pb-6">
      <h2 className="t-h3">{t("cms.notifications.testTitle")}</h2>
      <p className="mt-1 text-[13px] text-fog">{t("cms.notifications.testHint")}</p>
      <form action={formAction} className="mt-4 flex flex-wrap items-end gap-3">
        {channel !== "IN_APP" ? (
          <LabeledField
            label={t(
              channel === "EMAIL"
                ? "cms.notifications.targetEmail"
                : "cms.notifications.targetPhone",
            )}
            htmlFor="test-target"
            className="max-w-[360px] flex-1 basis-[220px]"
          >
            <input
              id="test-target"
              name="target"
              type={channel === "EMAIL" ? "email" : "text"}
              defaultValue={defaultTarget}
              required
              className={inputCls(false, "h-11")}
            />
          </LabeledField>
        ) : (
          <input type="hidden" name="target" value="self" />
        )}
        <Button type="submit" variant="secondary" disabled={pending}>
          <Send size={14} aria-hidden="true" />
          {pending ? t("cms.notifications.sending") : t("cms.notifications.sendBtn")}
        </Button>
      </form>

      {state.status ? (
        <div
          data-testid="test-send-result"
          className="mt-3 flex flex-wrap items-center gap-2 text-[13px]"
        >
          <CodeLabel domain="notificationStatus" code={state.status} locale={locale} />
          {state.error ? (
            <span className="font-mono text-[12px] text-fog">{state.error}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
