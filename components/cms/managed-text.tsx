"use client";

import { createContext, useContext, type ReactNode } from "react";
import { visibleHeadingText, type PublicHeadingOverrides } from "@/lib/public-headings";
import { NoBreakGuestDuration } from "@/components/ui/no-break-guest-duration";

const PublicHeadingsContext = createContext<PublicHeadingOverrides>({});

/** The public layout supplies only allowed, saved copy. SSR renders the same
 * state as hydration; nothing scans or replaces browser text nodes. */
export function ManagedHeadingsProvider({ values, children }: { values:PublicHeadingOverrides; children?:ReactNode }) {
  return <PublicHeadingsContext.Provider value={values}>{children}</PublicHeadingsContext.Provider>;
}
export function useManagedText(field?:string,fallback?:string):string {
  return visibleHeadingText(useContext(PublicHeadingsContext),field,fallback);
}
export function ManagedText({field,fallback,keepGuestDurationTogether}: {field?:string; fallback?:string; keepGuestDurationTogether?:boolean}) {
  const value=useManagedText(field,fallback);
  return <span className="managed-public-copy" data-content-key={field}>{keepGuestDurationTogether ? <NoBreakGuestDuration text={value} /> : value}</span>;
}
