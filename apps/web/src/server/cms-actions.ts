import "server-only";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/cms/form-state";
import { isLocale, type Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

import type { MutationResult } from "./catalog/common";
import { removeSolidBackground } from "./media/remove-bg";
import { putImage, UploadError, type MediaFolder } from "./storage";

/** FormData → objek polos (berkas diabaikan; ditangani `uploadImage`). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) out[key] = value;
  }
  return out;
}

export function fail(errors: Record<string, string>): FormState {
  return { status: "error", errors, at: Date.now() };
}

export function safeLocale(value: string): Locale {
  return isLocale(value) ? value : "id";
}

/**
 * Unggah gambar opsional. Mengembalikan kunci, `undefined` bila tidak ada berkas,
 * atau kode error untuk field.
 */
export async function uploadImage(
  fd: FormData,
  field: string,
  folder: MediaFolder,
  transform?: (bytes: Uint8Array) => Promise<Uint8Array>,
): Promise<{ key?: string; error?: string }> {
  const file = fd.get(field);
  if (!(file instanceof File) || file.size === 0) return {};
  try {
    return { key: await putImage(folder, file, transform) };
  } catch (error) {
    if (error instanceof UploadError) {
      return {
        error:
          error.code === "TOO_LARGE"
            ? "imageTooLarge"
            : error.code === "EMPTY"
              ? "imageEmpty"
              : "imageType",
      };
    }
    throw error;
  }
}

/**
 * Akhiri aksi simpan: error → state; sukses → revalidasi toko & daftar CMS, lalu
 * record baru dialihkan ke halaman formnya, record lama kembali ke mode baca.
 */
export function finish(
  result: MutationResult,
  locale: Locale,
  id: string | null,
  base: string,
): FormState {
  if (!result.ok) return fail(result.errors);
  revalidatePath(`/${locale}`, "layout");
  if (!id) redirect(localePath(locale, `${base}/${result.id}`) as Route);
  return { status: "saved", errors: {}, at: Date.now() };
}

/** Pager FormPage (‹ n/N ›) dari daftar id terurut. */
export function neighbors(
  ids: readonly string[],
  id: string,
  locale: Locale,
  base: string,
): { current: number; total: number; prevHref?: Route; nextHref?: Route } | undefined {
  const i = ids.indexOf(id);
  if (i < 0) return undefined;
  return {
    current: i + 1,
    total: ids.length,
    prevHref: i > 0 ? localePath(locale, `${base}/${ids[i - 1]}`) : undefined,
    nextHref: i < ids.length - 1 ? localePath(locale, `${base}/${ids[i + 1]}`) : undefined,
  };
}

/**
 * Gambar pop up info (kategori & grup nominal): berkas baru → kunci baru; centang "hapus" →
 * `null`; selain itu `undefined` (tidak diubah).
 */
export async function noticeImage(fd: FormData): Promise<{ key?: string | null; error?: string }> {
  const up = await uploadImage(fd, "noticeImage", "notices");
  if (up.error || up.key) return up;
  return fd.get("noticeImageRemove") === "on" ? { key: null } : {};
}

/**
 * Ikon nominal (D-046): berkas `iconImage`; centang `iconRemoveBg` → latar polos dibuang
 * (jadi transparan); centang `iconImageRemove` → `null` (kembali ke preset).
 */
export async function iconImage(fd: FormData): Promise<{ key?: string | null; error?: string }> {
  const removeBg = fd.get("iconRemoveBg") === "on";
  const up = await uploadImage(
    fd,
    "iconImage",
    "icons",
    removeBg ? removeSolidBackground : undefined,
  );
  if (up.error || up.key) return up;
  return fd.get("iconImageRemove") === "on" ? { key: null } : {};
}
