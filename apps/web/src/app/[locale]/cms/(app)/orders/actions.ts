"use server";

import { revalidatePath } from "next/cache";

import { actionActor } from "@/server/cms-auth";
import { bulkRetryCmsOrders } from "@/server/cms/fulfillment-actions";

export async function bulkRetryOrdersAction(fd: FormData): Promise<void> {
  const actor = await actionActor();
  if (!actor) return;
  const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string");
  await bulkRetryCmsOrders(actor, ids);
  revalidatePath("/[locale]/cms/orders", "page");
  revalidatePath("/[locale]/cms/orders/action", "page");
}
