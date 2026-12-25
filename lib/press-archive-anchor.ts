import { createHash } from "node:crypto";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";
/** Stable anchor only on the existing public press archive; unsafe source URLs receive no anchor. */
export function pressArchiveAnchor(url:unknown) {
 const safe=publicMediaCreditUrl(url);
 return safe?"press-"+createHash("sha256").update(safe).digest("hex").slice(0,24):undefined;
}