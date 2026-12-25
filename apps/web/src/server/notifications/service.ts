import "server-only";

import type { NotificationChannel, NotificationStatus } from "@/generated/prisma/enums";
import { contentLocale, type Locale } from "@/i18n/config";
import { maskPhone } from "@/lib/orders/rules";

import { db, type Tx } from "../db";
import { deliverMail, MailNotConfiguredError } from "../mail/transport";
import { assertCan } from "../policy";
import { writeAudit, type Actor } from "../audit";
import { NotFoundError } from "../catalog/common";

import {
  maskEmailRecipient,
  renderTemplate,
  wrapNotificationHtml,
  type NotificationVars,
} from "./templates";
import { sendWhatsappMessage } from "./whatsapp";

export type EnqueueNotificationInput = {
  jobKey: string;
  event: string;
  orderId?: string | null;
  userId?: string | null;
  phone?: string;
  email?: string;
  locale?: string;
  vars: NotificationVars;
  runAt?: Date;
};

/** Masukkan job notifikasi ke OutboxJob di dalam transaksi DB (idempoten). */
export async function enqueueNotificationTx(
  tx: Tx,
  input: EnqueueNotificationInput,
): Promise<void> {
  await tx.outboxJob.upsert({
    where: { idempotencyKey: `notify:${input.jobKey}` },
    update: {},
    create: {
      jobName: "notify",
      idempotencyKey: `notify:${input.jobKey}`,
      payload: {
        event: input.event,
        orderId: input.orderId ?? null,
        userId: input.userId ?? null,
        phone: input.phone ?? "",
        email: input.email ?? "",
        locale: contentLocale(input.locale),
        vars: input.vars,
      },
      runAt: input.runAt ?? new Date(),
    },
  });
}

async function deliverSingleChannel(input: {
  event: string;
  channel: NotificationChannel;
  userId?: string | null;
  orderId?: string | null;
  phone?: string;
  email?: string;
  locale: Locale;
  subject: string;
  body: string;
  now?: Date;
}): Promise<{ status: NotificationStatus; error: string }> {
  const now = input.now ?? new Date();
  let status: NotificationStatus = "SKIPPED";
  let error = "";
  let recipient = "";

  if (input.channel === "IN_APP") {
    if (!input.userId) {
      return { status: "SKIPPED", error: "NO_USER_ACCOUNT" };
    }
    status = "SENT";
    recipient = input.userId;
  } else if (input.channel === "EMAIL") {
    const email = (input.email ?? "").trim();
    if (!email) {
      return { status: "SKIPPED", error: "NO_EMAIL" };
    }
    recipient = maskEmailRecipient(email);
    try {
      await deliverMail({
        to: email,
        subject: input.subject || `Rusydani Diamond — ${input.event}`,
        text: input.body,
        html: wrapNotificationHtml(input.locale, input.subject, input.body),
      });
      status = "SENT";
    } catch (err) {
      if (err instanceof MailNotConfiguredError) {
        status = "NOT_CONFIGURED";
        error = "MAIL_NOT_CONFIGURED";
      } else {
        status = "FAILED";
        error = err instanceof Error ? err.message.slice(0, 180) : "MAIL_ERROR";
      }
    }
  } else if (input.channel === "WHATSAPP") {
    const phone = (input.phone ?? "").trim();
    if (!phone) {
      return { status: "SKIPPED", error: "NO_PHONE" };
    }
    recipient = maskPhone(phone);
    const waRes = await sendWhatsappMessage({ to: phone, text: input.body });
    status = waRes.status;
    error = waRes.ok ? "" : waRes.error;
  }

  await db.notificationLog.create({
    data: {
      event: input.event,
      channel: input.channel,
      userId: input.userId ?? null,
      orderId: input.orderId ?? null,
      recipient,
      subject: input.subject,
      body: input.body,
      status,
      error,
      ...(status === "SENT" && { sentAt: now }),
    },
  });

  return { status, error };
}

/** Eksekusi satu event notifikasi ke semua kanal template aktif untuk event tersebut. */
export async function dispatchNotificationPayload(
  payload: Record<string, unknown>,
  now = new Date(),
): Promise<{ sent: number; notConfigured: number; failed: number }> {
  const event = typeof payload.event === "string" ? payload.event : "";
  if (!event) return { sent: 0, notConfigured: 0, failed: 0 };

  const locale: Locale = contentLocale(typeof payload.locale === "string" ? payload.locale : null);
  const orderId = typeof payload.orderId === "string" ? payload.orderId : null;
  let userId = typeof payload.userId === "string" ? payload.userId : null;
  let phone = typeof payload.phone === "string" ? payload.phone : "";
  let email = typeof payload.email === "string" ? payload.email : "";
  const vars =
    typeof payload.vars === "object" && payload.vars !== null && !Array.isArray(payload.vars)
      ? ({ ...(payload.vars as NotificationVars) } satisfies NotificationVars)
      : {};

  // Jika orderId disediakan, lengkapi kontak dari DB & cek status untuk pengingat bayar.
  if (orderId) {
    const order = await db.order.findUnique({
      where: { id: orderId },
      select: {
        status: true,
        invoice: true,
        userId: true,
        phone: true,
        email: true,
        user: { select: { email: true } },
      },
    });
    if (!order) return { sent: 0, notConfigured: 0, failed: 0 };
    if (event === "PAYMENT_REMINDER") {
      if (order.status !== "AWAITING_PAYMENT") {
        return { sent: 0, notConfigured: 0, failed: 0 };
      }
      const alreadyReminded = await db.notificationLog.findFirst({
        where: { orderId, event: "PAYMENT_REMINDER" },
        select: { id: true },
      });
      if (alreadyReminded) return { sent: 0, notConfigured: 0, failed: 0 };
    }
    userId = userId ?? order.userId;
    phone = phone || order.phone;
    email = email || order.email || order.user?.email || "";
    vars.invoice = vars.invoice ?? order.invoice;
  } else if (userId && (!email || !phone)) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, phone: true },
    });
    if (user) {
      email = email || user.email;
      phone = phone || user.phone;
    }
  }

  const templates = await db.notificationTemplate.findMany({
    where: { event, active: true },
    orderBy: [{ channel: "asc" }],
  });

  let sent = 0;
  let notConfigured = 0;
  let failed = 0;

  for (const tpl of templates) {
    const rawSubj = locale === "en" && tpl.subjectEn ? tpl.subjectEn : tpl.subjectId;
    const rawBody = locale === "en" && tpl.bodyEn ? tpl.bodyEn : tpl.bodyId;
    const subject = renderTemplate(rawSubj, vars).trim();
    const body = renderTemplate(rawBody, vars).trim();
    if (!body) continue;

    const res = await deliverSingleChannel({
      event,
      channel: tpl.channel,
      userId,
      orderId,
      phone,
      email,
      locale,
      subject,
      body,
      now,
    });
    if (res.status === "SENT") sent += 1;
    else if (res.status === "NOT_CONFIGURED") notConfigured += 1;
    else if (res.status === "FAILED") failed += 1;
  }

  return { sent, notConfigured, failed };
}

/** Cron job / trigger manual: kirim pengingat WA untuk order yang berakhir <= 15 menit lagi. */
export async function runPaymentReminders(
  now = new Date(),
): Promise<{ checked: number; reminded: number }> {
  const in15m = new Date(now.getTime() + 15 * 60_000);
  const due = await db.order.findMany({
    where: {
      status: "AWAITING_PAYMENT",
      expiresAt: { gt: now, lte: in15m },
      notifications: { none: { event: "PAYMENT_REMINDER" } },
    },
    include: {
      lines: {
        take: 1,
        select: { gameNameId: true, gameNameEn: true, skuNameId: true, skuNameEn: true },
      },
    },
    take: 50,
  });

  let reminded = 0;
  for (const o of due) {
    const line = o.lines[0];
    const outcome = await dispatchNotificationPayload(
      {
        event: "PAYMENT_REMINDER",
        orderId: o.id,
        userId: o.userId,
        phone: o.phone,
        locale: o.locale,
        vars: {
          invoice: o.invoice,
          game:
            (contentLocale(o.locale) === "en" && line?.gameNameEn
              ? line.gameNameEn
              : line?.gameNameId) ?? "",
          item:
            (contentLocale(o.locale) === "en" && line?.skuNameEn
              ? line.skuNameEn
              : line?.skuNameId) ?? "",
          total: `Rp ${o.total.toString()}`,
        },
      },
      now,
    );
    if (outcome.sent + outcome.notConfigured + outcome.failed > 0) {
      reminded += 1;
    }
  }
  return { checked: due.length, reminded };
}

/** Uji kirim template notifikasi dari CMS Konten (merekam NotificationLog + AuditLog). */
export async function sendTestNotification(
  actor: Actor,
  templateId: string,
  targetRecipient: string,
  locale: Locale = "id",
): Promise<{ status: NotificationStatus; error: string }> {
  assertCan(actor.role, "content.manage");
  const tpl = await db.notificationTemplate.findUnique({ where: { id: templateId } });
  if (!tpl) throw new NotFoundError();

  const sampleVars: NotificationVars = {
    invoice: "INV-DEMO-0001",
    game: "Arena Legends",
    item: "86 Diamond",
    nickname: "AyuZen53",
    total: "Rp 23.700",
    payUrl: "https://rusydani.demo/id/order/INV-DEMO-0001",
    serial: "VOUCHER-DEMO-1234",
    status: locale === "en" ? "In progress" : "Sedang diproses",
    amount: "Rp 50.000",
    balance: "Rp 150.000",
  };

  const rawSubj = locale === "en" && tpl.subjectEn ? tpl.subjectEn : tpl.subjectId;
  const rawBody = locale === "en" && tpl.bodyEn ? tpl.bodyEn : tpl.bodyId;
  const subject = `[UJI] ${renderTemplate(rawSubj, sampleVars).trim()}`;
  const body = renderTemplate(rawBody, sampleVars).trim();

  const cleanTarget = targetRecipient.trim();
  const res = await deliverSingleChannel({
    event: tpl.event,
    channel: tpl.channel,
    userId: tpl.channel === "IN_APP" ? actor.id : null,
    email: tpl.channel === "EMAIL" ? cleanTarget : "",
    phone: tpl.channel === "WHATSAPP" ? cleanTarget : "",
    locale,
    subject,
    body,
  });

  await db.$transaction((tx) =>
    writeAudit(tx, actor, {
      action: "update",
      entity: "NotificationTemplate",
      entityId: tpl.id,
      reason: `Uji kirim ${tpl.channel} (${res.status})`,
    }),
  );

  return res;
}

export async function listUserNotifications(userId: string, limit = 20) {
  return db.notificationLog.findMany({
    where: { userId, channel: "IN_APP", status: "SENT" },
    orderBy: [{ createdAt: "desc" }],
    take: limit,
  });
}

export async function markAllUserNotificationsRead(
  userId: string,
  now = new Date(),
): Promise<void> {
  await db.notificationLog.updateMany({
    where: { userId, channel: "IN_APP", readAt: null },
    data: { readAt: now },
  });
}
