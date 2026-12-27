import { resolveExploreCommercialHref } from "./cta-constants";

export type PlaceLinkGroup = "history" | "visit" | "more";
export type PlaceRelatedLink = {
  group: PlaceLinkGroup;
  kind: string;
  title: string;
  href: string;
};

// Existing public selection, limits and ordering are supplied by the page.
// This only groups distinct presentation links; it does not fetch or rewrite content.
export function groupPlaceRelatedLinks(links: PlaceRelatedLink[], primaryHref?: string) {
  const groups: Record<PlaceLinkGroup, PlaceRelatedLink[]> = { history: [], visit: [], more: [] };
  const seen = new Set(primaryHref ? [primaryHref] : []);
  for (const link of links) {
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    groups[link.group].push(link);
  }
  return groups;
}

type CommercialInput = Parameters<typeof resolveExploreCommercialHref>[0];

// Suppress only an exact destination already visible in a resolved related card.
// A distinct explicit CMS CTA remains in place; its custom heading is surfaced
// as contextual copy in the matching card when the standalone CTA is redundant.
export function articleRelatedPresentation(input: CommercialInput, visibleRelatedHrefs: string[], hasExperiences: boolean) {
  const resolved = resolveExploreCommercialHref(input);
  const duplicateHref = visibleRelatedHrefs.includes(resolved.href) ? resolved.href : undefined;
  const standaloneCta = duplicateHref === undefined;
  return {
    duplicateHref,
    standaloneCta,
    // Existing ArticleCtaBlock includes /map for its contact fallback. Keep
    // this generic browse destination once across CTA and ContentContinue.
    showContinueDiscovery: !(standaloneCta && hasExperiences && resolved.kind === "contact"),
  };
}
