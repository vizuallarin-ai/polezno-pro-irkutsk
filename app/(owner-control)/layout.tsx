import type { ReactNode } from "react";
import styles from "./owner-control/owner-control.module.css";
export default function ControlLayout({children}: {children: ReactNode}) {
  return <html lang="ru"><body className={styles.body}>{children}</body></html>;
}
