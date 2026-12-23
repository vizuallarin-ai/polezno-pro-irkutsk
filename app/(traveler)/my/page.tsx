import type { Metadata } from "next";
import { GuestSaved } from "@/components/traveler/guest-saved";
export const metadata: Metadata = {
  title: "Мой Иркутск | Полезно про Иркутск",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function GuestTravelerPage() {
  return <GuestSaved />;
}
