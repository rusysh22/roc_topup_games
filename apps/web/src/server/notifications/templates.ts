import type { Locale } from "@/i18n/config";

export type NotificationVars = Record<string, string | number | undefined>;

export const PRD_NOTIFICATION_EVENTS = [
  "ORDER_CREATED",
  "PAYMENT_RECEIVED",
  "ORDER_SUCCESS",
  "ORDER_FAILED",
  "MANUAL_UPDATE",
  "PAYMENT_REMINDER",
  "WALLET_MOVEMENT",
  "REFUND_UPDATE",
] as const;

export type NotificationEventName = (typeof PRD_NOTIFICATION_EVENTS)[number];

export function renderTemplate(template: string, vars: NotificationVars): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = vars[key];
    return val === undefined || val === null ? "" : String(val);
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function wrapNotificationHtml(locale: Locale, subject: string, body: string): string {
  const safeSubj = escapeHtml(subject);
  const paragraphs = body
    .split(/\n+/)
    .filter(Boolean)
    .map(
      (line) =>
        `<p style="margin:0 0 12px;font-size:14px;line-height:22px">${escapeHtml(line)}</p>`,
    )
    .join("");
  return `<!doctype html><html lang="${locale}"><body style="margin:0;background:#000000;color:#F5F5F5;font-family:Inter,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 20px;font-weight:700;font-size:18px;color:#9E82EB">Maple TopUp</p>
<h1 style="margin:0 0 16px;font-size:18px;line-height:26px;color:#F5F5F5">${safeSubj}</h1>
${paragraphs}
</div></body></html>`;
}

export function maskEmailRecipient(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf("@");
  if (at <= 1) return trimmed ? "***" : "";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const shown = local.slice(0, Math.min(2, local.length));
  return `${shown}***@${domain}`;
}
