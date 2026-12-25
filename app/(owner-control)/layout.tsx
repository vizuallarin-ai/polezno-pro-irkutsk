import type { ReactNode } from "react";
import type { Viewport } from "next";
import "../design-system/brand-colors.css";
export const viewport: Viewport = { themeColor: "#1c7299" };
import styles from "./owner-control/owner-control.module.css";
export default function ControlLayout({children}: {children: ReactNode}) {
  return <html lang="ru"><body className={styles.body}>{children}</body></html>;
}
