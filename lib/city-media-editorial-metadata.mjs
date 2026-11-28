export function buildCityMediaEditorialMetadata(photo, licenseText) {
  return {
    caption: `${photo.title} · ${photo.author} · ${licenseText}`,
    licenseText,
  };
}
