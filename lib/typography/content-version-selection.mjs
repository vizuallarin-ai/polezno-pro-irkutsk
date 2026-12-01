/** Selects one user-visible record per state when Payload returns draft fallbacks. */
export function shouldNormalizeVersionDocument(document, { hasDrafts, draft }) {
  if (!hasDrafts) return true;
  if (draft) return document._status !== "published";
  return document._status === "published";
}
