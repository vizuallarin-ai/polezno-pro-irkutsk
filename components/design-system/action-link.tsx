import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatRussianText } from "@/lib/typography/russian";

type ActionLinkProps = {
  href: string;
  label: string;
  variant?: "primary" | "secondary";
  className?: string;
};

/** Shared Soft Heritage action. Uses the existing Russian presentation formatter. */
export function ActionLink({ href, label, variant = "primary", className }: ActionLinkProps) {
  return (
    <Link href={href} className={cn("sh-button", `sh-button--${variant}`, className)}>
      <span>{formatRussianText(label)}</span>
    </Link>
  );
}
