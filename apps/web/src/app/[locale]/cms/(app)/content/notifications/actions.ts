"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import type { NotificationStatus } from "@/generated/prisma/enums";
import { fieldErrors } from "@/server/catalog/schemas";
import { actionActor } from "@/server/cms-auth";
import { fail, finish, formObject, safeLocale } from "@/server/cms-actions";
import { notificationTemplateInput, saveNotificationTemplate } from "@/server/cms/notifications";
import { sendTestNotification } from "@/server/notifications/service";

export async function saveNotificationTemplateAction(
  id: string,
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });
  const raw = formObject(fd);
  const pre = notificationTemplateInput.safeParse(raw);
  if (!pre.success) return fail(fieldErrors(pre.error));
  const result = await saveNotificationTemplate(actor, id, raw);
  return finish(result, safeLocale(locale), id, "/cms/content/notifications");
}

export type TestSendState = {
  at?: number;
  ok?: boolean;
  status?: NotificationStatus;
  error?: string;
};

export async function testNotificationAction(
  templateId: string,
  locale: string,
  _state: TestSendState,
  fd: FormData,
): Promise<TestSendState> {
  const actor = await actionActor();
  if (!actor) return { at: Date.now(), ok: false, error: "FORBIDDEN" };
  const target = String(fd.get("target") ?? "").trim();
  const res = await sendTestNotification(actor, templateId, target, safeLocale(locale));
  revalidatePath(`/${safeLocale(locale)}/cms/content/notifications/${templateId}`);
  return {
    at: Date.now(),
    ok: res.status === "SENT",
    status: res.status,
    error: res.error,
  };
}
