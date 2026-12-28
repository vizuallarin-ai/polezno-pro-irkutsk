import type { PassportPartner } from "../../components/passport/passport-experience";
export const PARTNER_SEARCH_LIMIT = 256;
type Batch = { partners: PassportPartner[]; limited: boolean };
/** A failed/limited native source must not masquerade as an empty complete catalogue. */
export async function readPartnerSearchFeed(read: (limit: number) => Promise<Batch>): Promise<Batch & { failed: boolean }> {
  try {
    const data = await read(PARTNER_SEARCH_LIMIT);
    return { partners: data.partners.slice(0, PARTNER_SEARCH_LIMIT), limited: data.limited || data.partners.length > PARTNER_SEARCH_LIMIT, failed: false };
  } catch {
    return { partners: [], limited: false, failed: true };
  }
}
