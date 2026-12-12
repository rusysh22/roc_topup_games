"use client";

import type { ReactNode } from "react";

import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

/**
 * Tombol aksi di pratinjau DEMO (D-015): belum ada backend, jadi klik menampilkan toast
 * jujur "mode demo" — tidak ada sukses palsu (04 DON'T #13).
 */
export function DemoActionButton({
  locale,
  children,
  variant = "secondary",
  size = "sm",
  block,
  icon,
  className,
}: {
  locale: Locale;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  return (
    <Button
      variant={variant}
      size={size}
      block={block}
      icon={icon}
      className={className}
      onClick={() => toast({ tone: "info", title: t("account.demoAction") })}
    >
      {children}
    </Button>
  );
}
