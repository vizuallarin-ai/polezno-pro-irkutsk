export type TravelerSection = "current" | "city" | "saved";

export const travelerSectionChanged = "traveler-section-change";
/** Hashes are an existing public deep-link contract, not arbitrary panel ids. */
export function travelerSection(hash: string): TravelerSection {
  switch (hash) {
    case "#saved": return "saved";
    case "#city": return "city";
    default: return "current";
  }
}

export function canSelectTravelerSection(event: {
  button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean;
}) {
  return event.button === 0 && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
