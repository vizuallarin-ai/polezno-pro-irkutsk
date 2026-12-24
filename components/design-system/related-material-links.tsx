import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./related-material-links.module.css";

/** Shared secondary navigation for associated editorial or catalogue content. */
export function RelatedMaterialLinks({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

export function RelatedMaterialLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li className={styles.item}>
      <Link href={href} className={`sh-button sh-button--secondary ${styles.link}`}>
        <span>{children}</span>
      </Link>
    </li>
  );
}
