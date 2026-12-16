/** Sesi CMS berlaku maks 12 jam sejak login (09 §5); setelahnya wajib password + 2FA lagi. */
export const CMS_SESSION_MAX_HOURS = 12;

export function cmsSessionExpired(createdAt: Date, nowMs = Date.now()): boolean {
  return nowMs - createdAt.getTime() > CMS_SESSION_MAX_HOURS * 60 * 60 * 1000;
}
