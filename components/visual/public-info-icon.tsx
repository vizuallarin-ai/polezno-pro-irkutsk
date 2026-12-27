import { Info } from "lucide-react";

/** Decorative glyph only; the owning button supplies its accessible name and action. */
export function PublicInfoIcon() {
  return <Info size={16} aria-hidden="true" focusable="false" />;
}
