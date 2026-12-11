/** State hasil server action FormPage/Wizard (modul biasa agar bisa diimpor server & klien). */
export type FormState = {
  status: "idle" | "error" | "saved";
  /** `{ namaInput: kodeError }`, `_form` untuk error umum. Kode → `cms.errors.*`. */
  errors: Record<string, string>;
  /** Penanda unik tiap hasil, agar efek (toast, keluar mode edit) terpicu ulang. */
  at?: number;
};

export const INITIAL_FORM_STATE: FormState = { status: "idle", errors: {} };
