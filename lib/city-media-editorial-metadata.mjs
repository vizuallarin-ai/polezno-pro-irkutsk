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
  const legacyProcessingSuffixes = [
    " · оптимизировано для сайта (ресайз, WebP)",
    " · Downloaded verified Wikimedia Commons derivatives; EXIF orientation applied; resized within 1920x1280 and encoded as WebP quality 83. Attribution and license are retained in the manifest and Payload photo records.",
  ];
  const legacyCaptionBases = [
    `${photo.title} · ${photo.author} · ${license}`,
    normalized.caption,
  ];
  const legacyCaptions = new Set([
    ...legacyCaptionBases,
    ...legacyCaptionBases.flatMap((base) => legacyProcessingSuffixes.map((suffix) => `${base}${suffix}`)),
  ]);
  return caption !== normalized.caption && legacyCaptions.has(caption);
}

export function isLegacyGeneratedCityPhotoLicense(photo, value, manifestLicense) {
  const license = photo.licenseText || manifestLicense;
  const normalizedLicense = LICENSE_LABELS.get(license) || license;
  const legacyProcessingSuffixes = [
    " · оптимизировано для сайта (ресайз, WebP)",
    " · Downloaded verified Wikimedia Commons derivatives; EXIF orientation applied; resized within 1920x1280 and encoded as WebP quality 83. Attribution and license are retained in the manifest and Payload photo records.",
  ];
  const legacyLicenseLabels = new Set([license, normalizedLicense]);
  return typeof value === "string" && [...legacyLicenseLabels].some((label) => legacyProcessingSuffixes.some((suffix) => value === `${label}${suffix}`));
}
