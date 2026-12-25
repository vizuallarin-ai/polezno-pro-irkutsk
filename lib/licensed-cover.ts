import media from "@/docs/owner-content/licensed-city-media/manifest.json";

/** Match the actual local image, not the excursion slug: editors may change its cover. */
export function licensedCover(src?: string | null) {
  if (!src || !/^\/(?:api\/media\/file|media)\//.test(src)) return undefined;
  const filename = src.split("?")[0].split("/").pop()?.replace(/-\d+x\d+(?=\.)/, "");
  const photo = media.photos.find(item => item.filename === filename);
  if (!photo) return undefined;
  return {alt:photo.alt, title:photo.title, sourceTitle:photo.sourceTitle, modification:photo.modification, author:photo.author, source:photo.sourcePage,
    license:photo.license ?? media.license, licenseUrl:photo.licenseUrl ?? media.licenseUrl};
}
