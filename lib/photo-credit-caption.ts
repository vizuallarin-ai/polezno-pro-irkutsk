/** Remove only a caption that is an exact duplicate of an already-rendered author byline.
 * Longer source/legal/descriptive captions remain untouched. */
export function withoutDuplicatePhotoByline(caption?: string | null, author?: string | null): string | null | undefined {
  const clean = (s?: string | null) => s?.normalize("NFC").trim().replace(/^Фото(?::|\s+от:)\s*/iu, "").replace(/\s+/gu, " ").trim().toLocaleLowerCase("ru") ?? "";
  const name = clean(author);
  return name && clean(caption) === name ? undefined : caption;
}
