import "server-only";

import type { Tx } from "./db";

export type AlertInput = {
  type: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  entity: string;
  entityId: string;
  title: string;
  message: string;
};

/** Satu peringatan terbuka per jenis + objek: kejadian berulang memperbarui yang sudah ada. */
export async function ensureAdminAlert(tx: Pick<Tx, "adminAlert">, input: AlertInput) {
  const existing = await tx.adminAlert.findFirst({
    where: {
      type: input.type,
      entity: input.entity,
      entityId: input.entityId,
      resolvedAt: null,
    },
    select: { id: true },
  });
  if (existing) {
    await tx.adminAlert.update({
      where: { id: existing.id },
      data: { severity: input.severity, title: input.title, message: input.message },
    });
    return;
  }
  await tx.adminAlert.create({ data: input });
}
