import type { PassportPartner } from "@/components/passport/passport-experience";

export function coordinates(partner: PassportPartner): [number, number] | null {
  const { latitude, longitude } = partner;
  return latitude != null && longitude != null &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [longitude, latitude] : null;
}

export function partnerDirections(partner: PassportPartner): string | null {
  const point = coordinates(partner);
  const target = point ? [...point].reverse().join(",") : partner.address.trim();
  return target ? "https://yandex.ru/maps/?mode=routes&rtext=" + encodeURIComponent("~" + target) : null;
}
