import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PublicPageKind =
  | "explorer"
  | "route-detail"
  | "excursion-detail"
  | "events"
  | "event-detail"
  | "places"
  | "article-index"
  | "article-detail"
  | "photo-archive"
  | "photo-detail"
  | "passport"
  | "souvenirs"
  | "product-detail"
  | "maker-detail"
  | "business"
  | "contact"
  | "about"
  | "guides"
  | "ar-postcards"
  | "ar-postcard-detail"
  | "submission"
  | "policy";

export function PublicPageFrame({
  kind,
  className,
  children,
}: {
  kind: PublicPageKind;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("sh-template", className)}
      data-sh-template={kind}
    >
      {children}
    </div>
  );
}
