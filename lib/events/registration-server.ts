import type { Payload } from "payload";
import { isValidSlug } from "@/lib/slug";
import { formatPublicTextFields } from "@/lib/typography/russian";
import { projectCalendarEvent } from "./calendar";
import { canRegisterForEvent, eventDateTimeLabel } from "./registration";

/** Same published event source as the calendar/list; local API must honor public access. */
export async function readPublicEvent(payload: Payload, slug: unknown) {
  if (typeof slug !== "string" || !isValidSlug(slug)) return null;
  const result = await payload.find({
    collection: "events",
    where: { and: [{ slug: { equals: slug } }, { status: { equals: "published" } }] },
    overrideAccess: false,
    limit: 1,
    depth: 1,
  });
  const doc = result.docs[0];
  return doc && doc.slug === slug && projectCalendarEvent(doc) ? formatPublicTextFields(doc) : null;
}

/** Canonical, minimal server-resolved registration context. Query errors propagate. */
export async function readEventRegistration(payload: Payload, slug: unknown, now = new Date()) {
  const doc = await readPublicEvent(payload, slug);
  if (!doc || !canRegisterForEvent(doc, now)) return null;
  const event = projectCalendarEvent(doc);
  if (!event) return null;
  return { slug: event.slug, title: event.title, dateLabel: eventDateTimeLabel(event), venue: event.venue, address: event.address, price: event.price };
}
