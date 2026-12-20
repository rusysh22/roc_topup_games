import { z } from "zod";

/**
 * Validasi form auth (04 DO-8: Zod di boundary). Murni, dipakai server action & tes unit.
 * Pesan = kunci `auth.errors.*`; placeholder diisi UI (`{min}`, `{max}`).
 */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "auth.errors.required")
  .max(254, "auth.errors.emailInvalid")
  .pipe(z.email("auth.errors.emailInvalid"));

const password = z
  .string()
  .min(1, "auth.errors.required")
  .min(PASSWORD_MIN, "auth.errors.passwordShort")
  .max(PASSWORD_MAX, "auth.errors.passwordLong");

const otp = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "auth.errors.otpFormat");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "auth.errors.required").max(PASSWORD_MAX, "auth.errors.passwordLong"),
});

/** Masuk dengan email ATAU nomor WhatsApp (D-040); identitas diurai `parseLoginId`. */
export const signInIdSchema = z.object({
  login: z.string().trim().min(1, "auth.errors.required").max(254, "auth.errors.loginInvalid"),
  password: z.string().min(1, "auth.errors.required").max(PASSWORD_MAX, "auth.errors.passwordLong"),
});

export const emailSchema = z.object({ email });

export const otpSignInSchema = z.object({ email, otp });

export const signUpSchema = z
  .object({
    name: z.string().trim().min(2, "auth.errors.nameInvalid").max(60, "auth.errors.nameInvalid"),
    email,
    password,
    confirm: z.string(),
    agree: z.literal("on", { error: "auth.errors.agreeRequired" }),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "auth.errors.passwordMismatch",
  });

export const resetSchema = z
  .object({ email, otp, password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "auth.errors.passwordMismatch",
  });

export const totpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "auth.errors.otpFormat"),
});

export const backupCodeSchema = z.object({
  code: z.string().trim().min(1, "auth.errors.required").max(32, "auth.errors.invalidTotp"),
});

/** Kesalahan per field (field pertama yang gagal saja) → kunci i18n. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/**
 * Kode error Better Auth → kunci `auth.errors.*`. Kode tak dikenal → `generic`
 * (kode mentah tidak pernah tampil di UI, 04 DON'T-10).
 */
export function authErrorKey(code: string | undefined): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_EMAIL":
    case "INVALID_PASSWORD":
    case "USER_NOT_FOUND":
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return "auth.errors.invalidCredentials";
    case "EMAIL_NOT_VERIFIED":
      return "auth.errors.emailNotVerified";
    case "INVALID_OTP":
      return "auth.errors.invalidOtp";
    case "OTP_EXPIRED":
    case "OTP_HAS_EXPIRED":
      return "auth.errors.otpExpired";
    case "TOO_MANY_ATTEMPTS":
      return "auth.errors.tooManyAttempts";
    case "INVALID_CODE":
    case "INVALID_BACKUP_CODE":
    case "INVALID_TWO_FACTOR_CODE":
      return "auth.errors.invalidTotp";
    case "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE":
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return "auth.errors.locked";
    case "INVALID_TWO_FACTOR_COOKIE":
    case "SESSION_EXPIRED":
    case "SESSION_NOT_FRESH":
    case "TWO_FACTOR_NOT_ENABLED":
      return "auth.errors.sessionExpired";
    case "PASSWORD_TOO_SHORT":
      return "auth.errors.passwordShort";
    case "PASSWORD_TOO_LONG":
      return "auth.errors.passwordLong";
    default:
      return "auth.errors.generic";
  }
}
