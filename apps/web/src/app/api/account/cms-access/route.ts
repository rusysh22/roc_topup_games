import { NextResponse } from "next/server";

import { db } from "@/server/db";
import { currentSession } from "@/server/user-session";

export const dynamic = "force-dynamic";

/**
 * Apakah pengguna toko yang sedang masuk juga staf CMS aktif? Dipakai menu akun header untuk
 * menampilkan tombol "Buka CMS" (feedback klien Maple). Hanya boolean — tanpa peran/detail.
 * Akses CMS tetap dijaga penuh oleh `/cms` sendiri (login CMS + 2FA wajib).
 */
export async function GET() {
  const s = await currentSession();
  const cms = s
    ? Boolean(
        await db.cmsUser.findFirst({
          where: { userId: s.user.id, active: true },
          select: { id: true },
        }),
      )
    : false;
  return NextResponse.json({ cms }, { headers: { "cache-control": "no-store" } });
}
