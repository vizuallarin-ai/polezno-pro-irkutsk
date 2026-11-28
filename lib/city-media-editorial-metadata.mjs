const LICENSE_LABELS = new Map([
  ["CC BY 4.0", "CC BY 4.0 — Creative Commons Attribution 4.0 International"],
  ["CC BY-SA 4.0", "CC BY-SA 4.0 — Creative Commons Attribution-Share Alike 4.0 International"],
]);

export function buildCityMediaEditorialMetadata(photo, licenseText) {
  const normalizedLicense = LICENSE_LABELS.get(licenseText) || licenseText;
  return {
    caption: `${photo.title} · ${photo.author} · ${normalizedLicense}`,
    licenseText: normalizedLicense,
  };
}

export function isLegacyGeneratedCityMediaCaption(photo, caption, manifestLicense) {
  const license = photo.licenseText || manifestLicense;
  const normalized = buildCityMediaEditorialMetadata(photo, license);
  const legacyProcessingSuffix = " · оптимизировано для сайта (ресайз, WebP)";
  const legacyCaptions = new Set([
    `${photo.title} · ${photo.author} · ${license}`,
    `${normalized.caption}${legacyProcessingSuffix}`,
    `${photo.title} · ${photo.author} · ${license}${legacyProcessingSuffix}`,
  ]);
  return caption !== normalized.caption && legacyCaptions.has(caption);
}
