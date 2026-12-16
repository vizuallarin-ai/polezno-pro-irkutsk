import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatRussianText } from "@/lib/typography/russian";

type ActionLinkProps = {
  href: string;
  label: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary";
  className?: string;
};

/** Shared Soft Heritage action. Uses the existing Russian presentation formatter. */
export function ActionLink({ href, label, icon, variant = "primary", className }: ActionLinkProps) {
  return (
    <Link href={href} className={cn("sh-button", `sh-button--${variant}`, className)}>
      <span>{formatRussianText(label)}</span>
      {icon ? <span aria-hidden="true">{icon}</span> : null}
    </Link>
  );
}
