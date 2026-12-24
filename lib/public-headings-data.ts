import { cache } from "react";
import { normalizeHeadingOverrides, type PublicHeadingOverrides } from "./public-headings";

/** Public settings only; no draft documents, SEO, URLs or private record fields. */
export const getPublicHeadings = cache(async ():Promise<PublicHeadingOverrides> => {
  if (!process.env.DATABASE_URL) return {};
  try {
    const { getPayloadClient } = await import("@/lib/payload");
    const payload = await getPayloadClient();
    const settings = await payload.findGlobal({slug:"public-headings", depth:0, overrideAccess:false});
    return normalizeHeadingOverrides(settings);
  } catch {
    // A site that has not yet been migrated stays readable from the reviewed defaults.
    return {};
  }
});
