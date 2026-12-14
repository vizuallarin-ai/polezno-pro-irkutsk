function visibleText(fragment) {
  return fragment
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;|&#xA0;|&#8239;|&#x202F;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function containsVisibleText(html, expectedText) {
  const expected = visibleText(expectedText);
  return expected.length > 0 && visibleText(html).includes(expected);
}

export function resolveOwnerPhotoPhotographer(photo, sources) {
  const photographer = sources?.[photo?.source]?.photographer;
  if (typeof photographer !== "string" || photographer.trim().length === 0) {
    throw new Error(`Owner photo source metadata is missing for ${String(photo?.id ?? "unknown photo")}.`);
  }
  return photographer.trim();
}

export function hasReviewedOwnerPhotoCredits(html, sources) {
  const visibleBylines = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((match) => visibleText(match[1]))
    .filter((text) => text.startsWith("Автор:"));

  const requiredPhotographers = [...new Set(
    Object.values(sources || {})
      .map((source) => source?.photographer)
      .filter((photographer) => typeof photographer === "string" && photographer.trim().length > 0)
      .map((photographer) => photographer.trim()),
  )];

  return requiredPhotographers.length > 0 && requiredPhotographers.every((photographer) =>
    visibleBylines.includes(`Автор: ${photographer}`),
  );
}
