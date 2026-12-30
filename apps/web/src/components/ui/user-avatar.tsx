import { cx } from "@/lib/cx";

/**
 * Foto profil bawaan: huruf pertama nama di lingkaran ungu merek. Digambar sebagai SVG: huruf
 * diletakkan dari tinggi huruf kapitalnya (±0,72em pada ketiga font, D-067), bukan dari tinggi
 * baris, sehingga tepat di tengah pada ukuran apa pun.
 */
export function UserAvatar({
  name,
  size = 36,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "?";
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      aria-hidden="true"
      data-testid="user-avatar"
      className={cx("block flex-none", className)}
    >
      <circle
        cx="20"
        cy="20"
        r="19"
        fill="var(--volt-tint)"
        stroke="var(--volt)"
        strokeWidth="1.5"
      />
      <text
        x="20"
        y="20"
        dy="0.36em"
        textAnchor="middle"
        fontSize="19"
        fontWeight="700"
        fill="var(--volt)"
      >
        {initial}
      </text>
    </svg>
  );
}
