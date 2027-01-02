/**
 * Kenali permintaan yang hanya masuk akal dari pemindai celah (D-077). Fungsi murni: dipakai
 * `proxy.ts` untuk menolak dan route pencatat untuk memastikan ulang jenisnya.
 *
 * Polanya sengaja sempit. Lebih baik satu pemindai lolos ke halaman 404 biasa daripada pembeli
 * yang mencari game ikut ditolak.
 */
export type ScanHit = "PROBE" | "INJECTION";

const PROBE_PATH = [
  // Berkas rahasia & cadangan di akar situs.
  /\/\.(?:env|git|svn|hg|aws|ssh|docker|htaccess|htpasswd|ds_store|vscode|idea|npmrc)(?:[./]|$)/i,
  // Aplikasi lain yang tidak ada di sini (WordPress, panel database, CGI, PHP/ASP/JSP).
  /\/(?:wp-(?:admin|login|content|includes|json|config)|xmlrpc|phpmyadmin|pma|adminer|cgi-bin|boaform|hnap1|solr|actuator|server-status|owa|autodiscover)(?:[./]|$)/i,
  /\/vendor\/phpunit\//i,
  /\.(?:php\d?|phtml|aspx?|jspx?|cgi|bak|sql|ini|log|swp)(?:\/|$)/i,
];

const INJECTION = [
  /<\s*script\b/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\binformation_schema\b/i,
  /['"]\s*or\s+['"]?\d+['"]?\s*=\s*['"]?\d/i,
  /\b(?:sleep|benchmark|pg_sleep|waitfor\s+delay)\s*\(/i,
  /(?:\.\.[\\/]){2,}/,
  /\/etc\/(?:passwd|shadow)\b/i,
  /\$\{\s*jndi:/i,
  /\bon(?:error|load)\s*=\s*['"]?\w+\s*\(/i,
  /\u0000/,
];

function decode(value: string): string {
  let out = value.replace(/\+/g, " ");
  // Dua kali: penyandian ganda adalah cara umum melewati penyaring.
  for (let i = 0; i < 2; i++) {
    try {
      out = decodeURIComponent(out);
    } catch {
      break;
    }
  }
  return out;
}

export function scanRequest(pathname: string, search: string): ScanHit | null {
  const path = decode(pathname);
  const full = `${path}${decode(search)}`;
  if (INJECTION.some((re) => re.test(full))) return "INJECTION";
  return PROBE_PATH.some((re) => re.test(path)) ? "PROBE" : null;
}

/** Alamat asli yang diteruskan proxy ke route pencatat. */
export const BLOCKED_URL_HEADER = "x-rd-blocked-url";
export const BLOCKED_ROUTE = "/api/security/blocked";
