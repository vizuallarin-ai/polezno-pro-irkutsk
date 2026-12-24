import type { ComponentPropsWithoutRef } from "react";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";
import { SOCIAL_MARKS, type SocialBrand } from "@/lib/social-contact";
import styles from "./social-icon-link.module.css";

type Props = Omit<ComponentPropsWithoutRef<"a">, "href" | "children" | "title" | "aria-label" | "target" | "rel"> & {
  brand: SocialBrand;
  href: string;
  tone?: "light" | "dark";
  label?: string;
  newTab?: boolean;
};

export function SocialIconLink({ brand, href, tone = "light", label, newTab = true, className, ...props }: Props) {
  const safeHref = normalizePublicHttpsUrl(href);
  if (!safeHref) return null;
  const mark = SOCIAL_MARKS[brand];
  return (
    <a {...props} className={[styles.link, className].filter(Boolean).join(" ")}
      data-social-brand={brand} data-tone={tone}
      href={safeHref} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined}
      title={label || mark.label} aria-label={label || mark.label}>
      {/* The downloaded official marks are local, small, and never require a third-party request. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mark.asset} width={27} height={27} alt="" draggable={false} aria-hidden="true" />
      {brand === "instagram" && <span className={styles.asterisk} aria-hidden="true">*</span>}
    </a>
  );
}
