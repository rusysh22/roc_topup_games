import "server-only";

import type { ManualTaskStatus } from "@/generated/prisma/enums";
import { maskPhone } from "@/lib/orders/rules";

import { writeAudit, type Actor } from "../audit";
import { FieldError, NotFoundError } from "../catalog/common";
import { db } from "../db";
import { fulfillOrder, settleInFlight, type FulfillOutcome } from "../fulfillment/engine";
import { enqueueOrderNotificationTx } from "../notifications/order-events";
import { assertPaymentComplete } from "../orders/paid";
import { transitionOrder } from "../orders/state-machine";
import { earnPointsForOrder } from "../points/ledger";
import { assertCan, can } from "../policy";
import { assertNoApprovedRefund } from "../refunds/settle";
import { maybeAutoRefundFailedOrder } from "../wallet/refund";

function actorString(actor: Actor): string {
  return `cms:${actor.id}`;
}

/** Daftar antrean manual untuk Kanban CMS (09 §2.4). */
export async function listCmsManualTasks(actor: Actor, now = new Date()) {
  assertCan(actor.role, "orders.view");
  const showFullPhone = can(actor.role, "orders.viewFullPhone");

  const tasks = await db.manualTask.findMany({
    orderBy: [{ slaDueAt: "asc" }, { createdAt: "asc" }],
    take: 200,
    include: {
      assignee: { select: { id: true, name: true, email: true } },
      orderLine: {
        include: {
          order: {
            select: {
              id: true,
              invoice: true,
              status: true,
              phone: true,
              createdAt: true,
              completedAt: true,
            },
          },
          game: { select: { slug: true, nameId: true, nameEn: true, loginViaWhatsapp: true } },
          sku: { select: { code: true, nameId: true, nameEn: true, manualSlaMinutes: true } },
        },
      },
    },
  });

  const waitingIds = tasks.filter((t) => t.status === "WAITING").map((t) => t.id);

  return tasks.map((t) => {
    const o = t.orderLine.order;
    const isTerminal = t.status === "DONE" || t.status === "FAILED";
    const msLeft = t.slaDueAt.getTime() - now.getTime();
    const isOverdue = !isTerminal && msLeft <= 0;
    const isWarning = !isTerminal && msLeft < 24 * 60 * 60 * 1000;
    const waitingPos = t.status === "WAITING" ? waitingIds.indexOf(t.id) + 1 : null;
    return {
      id: t.id,
      status: t.status,
      notes: t.notes,
      proofKey: t.proofKey,
      slaDueAt: t.slaDueAt.toISOString(),
      completedAt: t.completedAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      isOverdue,
      isWarning,
      queuePosition: waitingPos,
      assignee: t.assignee,
      orderId: o.id,
      invoice: o.invoice,
      orderStatus: o.status,
      phone: showFullPhone ? o.phone : maskPhone(o.phone),
      gameName: t.orderLine.gameNameId,
      gameNameEn: t.orderLine.gameNameEn || t.orderLine.gameNameId,
      skuName: t.orderLine.skuNameId,
      skuNameEn: t.orderLine.skuNameEn || t.orderLine.skuNameId,
      skuCode: t.orderLine.sku.code,
      qty: t.orderLine.qty,
      accountData: t.orderLine.accountData,
      loginViaWhatsapp: t.orderLine.game.loginViaWhatsapp,
      nickname: t.orderLine.nickname,
    };
  });
}

export async function updateCmsManualTaskStatus(
  actor: Actor,
  taskId: string,
  input: {
    toStatus: ManualTaskStatus;
    notes?: string;
    proofKey?: string;
    assignToSelf?: boolean;
  },
  now = new Date(),
): Promise<{ ok: true; orderStatus: string } | { ok: false; error: string }> {
  if (input.toStatus === "DONE") {
    assertCan(actor.role, "orders.markSuccess");
  } else {
    assertCan(actor.role, "orders.retry");
  }

  const cleanNotes = (input.notes ?? "").trim().slice(0, 500);

  return db.$transaction(async (tx) => {
    const task = await tx.manualTask.findUnique({
      where: { id: taskId },
      include: {
        orderLine: {
          include: {
            order: { select: { id: true, status: true, invoice: true, total: true } },
          },
        },
      },
    });
    if (!task) throw new NotFoundError();

    if (input.toStatus !== "FAILED") await assertNoApprovedRefund(tx, task.orderLine.order.id);
    if (input.toStatus === "DONE") await assertPaymentComplete(tx, actor, task.orderLine.order);

    const effectiveProofKey = input.proofKey?.trim() || task.proofKey || "";
    if (input.toStatus === "DONE" && !effectiveProofKey) {
      return { ok: false, error: "proofRequired" };
    }

    const order = task.orderLine.order;
    const assigneeId = input.assignToSelf
      ? actor.id
      : input.toStatus === "IN_PROGRESS" && !task.assigneeId
        ? actor.id
        : task.assigneeId;

    const updated = await tx.manualTask.update({
      where: { id: task.id },
      data: {
        status: input.toStatus,
        ...(assigneeId && { assigneeId }),
        ...(cleanNotes && { notes: cleanNotes }),
        ...(effectiveProofKey && { proofKey: effectiveProofKey }),
        ...(input.toStatus === "DONE" && { completedAt: now }),
      },
    });

    const aStr = actorString(actor);
    let finalOrderStatus = order.status;

    if (input.toStatus === "DONE") {
      if (order.status !== "SUCCESS") {
        await transitionOrder(tx, order.id, "SUCCESS", aStr, {
          type: "MANUAL_SUCCESS",
          data: {
            taskId: task.id,
            proofKey: effectiveProofKey,
            ...(cleanNotes && { notes: cleanNotes }),
          },
          completedAt: now,
        });
        await earnPointsForOrder(tx, order.id, now);
        await enqueueOrderNotificationTx(tx, {
          orderId: order.id,
          event: "ORDER_SUCCESS",
          jobKey: `order:${order.id}:manual-done:${task.id}`,
          extraVars: { serial: effectiveProofKey, status: "SUCCESS" },
        });
        finalOrderStatus = "SUCCESS";
      }
      await tx.adminAlert.updateMany({
        where: { entity: "Order", entityId: order.id, resolvedAt: null },
        data: { resolvedAt: now },
      });
    } else if (input.toStatus === "FAILED") {
      if (order.status !== "FAILED") {
        await transitionOrder(tx, order.id, "FAILED", aStr, {
          type: "MANUAL_FAILED",
          data: { taskId: task.id, ...(cleanNotes && { notes: cleanNotes }) },
        });
        const refunded = await maybeAutoRefundFailedOrder(tx, order.id, "system:auto-refund", now);
        finalOrderStatus = refunded ? "REFUNDED" : "FAILED";
        await enqueueOrderNotificationTx(tx, {
          orderId: order.id,
          event: "ORDER_FAILED",
          jobKey: `order:${order.id}:manual-failed:${task.id}`,
          extraVars: { status: finalOrderStatus },
        });
      }
    } else if (input.toStatus === "ON_HOLD") {
      if (order.status !== "ON_HOLD") {
        await transitionOrder(tx, order.id, "ON_HOLD", aStr, {
          type: "MANUAL_ON_HOLD",
          data: { taskId: task.id, ...(cleanNotes && { notes: cleanNotes }) },
        });
        finalOrderStatus = "ON_HOLD";
      } else {
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: "MANUAL_TASK_UPDATED",
            fromStatus: order.status,
            toStatus: order.status,
            actor: aStr,
            data: { status: input.toStatus, ...(cleanNotes && { notes: cleanNotes }) },
          },
        });
      }
    } else {
      // WAITING or IN_PROGRESS
      if (order.status !== "MANUAL_QUEUE") {
        await transitionOrder(tx, order.id, "MANUAL_QUEUE", aStr, {
          type: "MANUAL_QUEUED",
          data: { taskId: task.id, status: input.toStatus },
        });
        finalOrderStatus = "MANUAL_QUEUE";
      } else {
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: "MANUAL_TASK_UPDATED",
            fromStatus: order.status,
            toStatus: order.status,
            actor: aStr,
            data: { status: input.toStatus, ...(cleanNotes && { notes: cleanNotes }) },
          },
        });
      }
    }

    if (input.toStatus === "ON_HOLD" || input.toStatus === "IN_PROGRESS") {
      await enqueueOrderNotificationTx(tx, {
        orderId: order.id,
        event: "MANUAL_UPDATE",
        jobKey: `order:${order.id}:manual:${task.id}:${input.toStatus}:${now.getTime()}`,
        extraVars: { status: input.toStatus },
      });
    }

    await writeAudit(tx, actor, {
      action: input.toStatus === "DONE" ? "manual_success" : "manual_update",
      entity: "ManualTask",
      entityId: task.id,
      before: task,
      after: updated,
    });

    return { ok: true, orderStatus: finalOrderStatus };
  });
}

export async function retryCmsOrderFulfillment(
  actor: Actor,
  orderId: string,
): Promise<FulfillOutcome> {
  assertCan(actor.role, "orders.retry");
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true, invoice: true, status: true, total: true },
  });
  if (!order) throw new NotFoundError();

  await assertNoApprovedRefund(db, order.id);
  await assertPaymentComplete(db, actor, order);
  const outcome =
    (await settleInFlight(order.id)) ??
    (await fulfillOrder(order.id, { forceRetry: true, actor: actorString(actor) }));

  await db.$transaction(async (tx) => {
    await writeAudit(tx, actor, {
      action: "retry",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: { status: outcome.orderStatus ?? order.status, fulfillStatus: outcome.status },
    });
  });

  return outcome;
}

export async function switchCmsOrderSupplier(
  actor: Actor,
  orderId: string,
  supplierId: string,
): Promise<FulfillOutcome> {
  assertCan(actor.role, "orders.retry");
  const [order, supplier] = await Promise.all([
    db.order.findUnique({
      where: { id: orderId },
      include: { lines: { take: 1, select: { skuId: true } } },
    }),
    db.supplier.findUnique({
      where: { id: supplierId },
      select: { id: true, code: true, active: true },
    }),
  ]);
  if (!order) throw new NotFoundError();
  if (!supplier || !supplier.active) {
    throw new FieldError({ supplierId: "notFound" });
  }
  const line = order.lines[0];
  if (line) {
    const mapping = await db.skuSupplier.findUnique({
      where: { skuId_supplierId: { skuId: line.skuId, supplierId } },
      select: { active: true },
    });
    if (!mapping || !mapping.active) {
      throw new FieldError({ supplierId: "skuNotMapped" });
    }
  }

  await assertNoApprovedRefund(db, order.id);
  await assertPaymentComplete(db, actor, order);
  const outcome =
    (await settleInFlight(order.id)) ??
    (await fulfillOrder(order.id, {
      preferredSupplierId: supplierId,
      forceRetry: true,
      actor: actorString(actor),
    }));

  await db.$transaction(async (tx) => {
    await writeAudit(tx, actor, {
      action: "switch_supplier",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: {
        supplierId,
        supplierCode: supplier.code,
        status: outcome.orderStatus ?? order.status,
      },
    });
  });

  return outcome;
}

export async function markCmsOrderManualSuccess(
  actor: Actor,
  orderId: string,
  input: { proofKey: string; notes?: string },
  now = new Date(),
): Promise<{ ok: true } | { ok: false; error: string }> {
  assertCan(actor.role, "orders.markSuccess");
  const proofKey = input.proofKey.trim();
  if (!proofKey) return { ok: false, error: "proofRequired" };
  const notes = (input.notes ?? "").trim().slice(0, 500);

  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { lines: { take: 1, include: { manualTask: true } } },
    });
    if (!order) throw new NotFoundError();
    if (order.status === "SUCCESS") return { ok: true };
    await assertNoApprovedRefund(tx, order.id);
    await assertPaymentComplete(tx, actor, order);
    if (
      order.status !== "FAILED" &&
      order.status !== "ON_HOLD" &&
      order.status !== "MANUAL_QUEUE" &&
      order.status !== "PROCESSING" &&
      order.status !== "PAID"
    ) {
      return { ok: false, error: "invalidStatus" };
    }

    const line = order.lines[0];
    if (line) {
      await tx.manualTask.upsert({
        where: { orderLineId: line.id },
        create: {
          orderLineId: line.id,
          status: "DONE",
          assigneeId: actor.id,
          slaDueAt: now,
          notes,
          proofKey,
          completedAt: now,
        },
        update: {
          status: "DONE",
          assigneeId: actor.id,
          notes,
          proofKey,
          completedAt: now,
        },
      });
    }

    await transitionOrder(tx, order.id, "SUCCESS", actorString(actor), {
      type: "MANUAL_SUCCESS",
      data: { proofKey, ...(notes && { notes }) },
      completedAt: now,
    });
    await earnPointsForOrder(tx, order.id, now);
    await enqueueOrderNotificationTx(tx, {
      orderId: order.id,
      event: "ORDER_SUCCESS",
      jobKey: `order:${order.id}:manual-success`,
      extraVars: { serial: proofKey, status: "SUCCESS" },
    });
    await tx.adminAlert.updateMany({
      where: { entity: "Order", entityId: order.id, resolvedAt: null },
      data: { resolvedAt: now },
    });
    await writeAudit(tx, actor, {
      action: "manual_success",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status },
      after: { status: "SUCCESS", proofKey },
    });
    return { ok: true };
  });
}

export async function releaseCmsOrderHold(
  actor: Actor,
  orderId: string,
  now = new Date(),
): Promise<FulfillOutcome> {
  assertCan(actor.role, "orders.retry");
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, total: true },
    });
    if (!order) throw new NotFoundError();
    if (order.status !== "ON_HOLD") return;
    await assertNoApprovedRefund(tx, order.id);
    await assertPaymentComplete(tx, actor, order);

    await transitionOrder(tx, order.id, "PAID", actorString(actor), {
      type: "HOLD_RELEASED",
      data: { by: actor.name },
    });
    await tx.adminAlert.updateMany({
      where: { entity: "Order", entityId: order.id, resolvedAt: null },
      data: { resolvedAt: now },
    });
    await writeAudit(tx, actor, {
      action: "release_hold",
      entity: "Order",
      entityId: order.id,
      before: { status: "ON_HOLD" },
      after: { status: "PAID" },
    });
  });

  return fulfillOrder(orderId, { forceRetry: true, actor: actorString(actor), now });
}

export async function bulkRetryCmsOrders(
  actor: Actor,
  orderIds: readonly string[],
): Promise<number> {
  assertCan(actor.role, "orders.retry");
  let retried = 0;
  for (const id of orderIds.slice(0, 50)) {
    const out = await retryCmsOrderFulfillment(actor, id).catch(() => null);
    if (out && out.status !== "SKIPPED") retried += 1;
  }
  return retried;
}
