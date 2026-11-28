const LICENSE_LINKS: ReadonlyArray<{ match: string; href: string }> = [
  { match: "CC BY-SA 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { match: "CC BY 4.0", href: "https://creativecommons.org/licenses/by/4.0/" },
  { match: "CC BY 2.0", href: "https://creativecommons.org/licenses/by/2.0/" },
];

export function getPhotoLicenseHref(licenseText?: string | null): string | undefined {
  if (!licenseText) return undefined;
  return LICENSE_LINKS.find(({ match }) => licenseText.includes(match))?.href;
}
