import type { ReactNode } from "react";
export default function ControlLayout({children}: {children: ReactNode}) {
  return <html lang="ru"><body style={{fontFamily:"system-ui, sans-serif", margin:0, background:"#f4f7f5", color:"#183328"}}>{children}</body></html>;
}
