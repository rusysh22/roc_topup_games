import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { isPrivateMedia, mediaSignature } from "@/lib/media-token";

/**
 * Penyimpanan media (05 §1: S3-compatible). Batch 02 memakai adapter DISK lokal karena
 * MinIO/Docker belum tersedia di mesin dev (lihat 03_MEMORY); antarmuka `put/get` sama
 * sehingga adapter S3 bisa menggantikannya tanpa mengubah pemanggil.
 *
 * DB hanya menyimpan KUNCI objek (`games/abc123.webp`), URL dibentuk saat render.
 */

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
} as const;
type ImageExt = keyof typeof IMAGE_TYPES;

/** Kenali gambar dari magic bytes — MIME dari klien tidak dipercaya. */
export function sniffImage(bytes: Uint8Array): ImageExt | null {
  const b = bytes;
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return "png";
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (
    b.length >= 12 &&
    String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === "RIFF" &&
    String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export class UploadError extends Error {
  constructor(readonly code: "TOO_LARGE" | "BAD_TYPE" | "EMPTY") {
    super(code);
  }
}

const KEY_PATTERN = /^[a-z0-9-]+\/[a-z0-9]+\.(png|jpg|webp)$/;

export function isValidKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

function root(): string {
  // Folder media = data runtime, bukan kode: jangan ikut di-trace ke bundle standalone.
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? path.join(process.cwd(), ".data", "media"),
  );
}

function resolveKey(key: string): string {
  if (!isValidKey(key)) throw new Error("Kunci media tidak valid");
  const full = path.resolve(/*turbopackIgnore: true*/ root(), key);
  if (!full.startsWith(root() + path.sep)) throw new Error("Kunci media keluar dari root");
  return full;
}

/** Validasi + simpan gambar. Mengembalikan kunci objek. */
export type MediaFolder =
  "games" | "banners" | "skus" | "proofs" | "articles" | "notices" | "icons" | "promos" | "refunds";

export async function putImage(
  folder: MediaFolder,
  file: File,
  /** Olah byte sebelum disimpan (mis. hapus latar ikon); hasil wajib gambar yang valid. */
  transform?: (bytes: Uint8Array) => Promise<Uint8Array>,
): Promise<string> {
  if (file.size === 0) throw new UploadError("EMPTY");
  if (file.size > MAX_IMAGE_BYTES) throw new UploadError("TOO_LARGE");
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(bytes)) throw new UploadError("BAD_TYPE");
  if (transform) bytes = new Uint8Array(await transform(bytes));
  const ext = sniffImage(bytes);
  if (!ext) throw new UploadError("BAD_TYPE");
  const key = `${folder}/${randomBytes(12).toString("hex")}.${ext}`;
  const full = resolveKey(key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, bytes);
  return key;
}

export async function getObject(key: string): Promise<{ body: Uint8Array; type: string } | null> {
  if (!isValidKey(key)) return null;
  try {
    const body = await readFile(/*turbopackIgnore: true*/ resolveKey(key));
    const ext = key.slice(key.lastIndexOf(".") + 1) as ImageExt;
    return { body, type: IMAGE_TYPES[ext] };
  } catch {
    return null;
  }
}

/** URL untuk kunci media. Bukti kirim & refund mendapat tanda tangan yang kedaluwarsa (D-072). */
export function mediaUrl(key: string | null | undefined): string | undefined {
  if (!key) return undefined;
  return isPrivateMedia(key) ? `/api/media/${key}?${mediaSignature(key)}` : `/api/media/${key}`;
}
