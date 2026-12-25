import assert from "node:assert/strict";
import test from "node:test";
import type { Payload } from "payload";
import { Events } from "@/payload/collections/Events";
import { canRegisterForEvent, eventDateTimeLabel, eventIsUpcoming, eventRegistrationHref, isEventRegistrationSource, publicEventPoster } from "@/lib/events/registration";
import { readEventRegistration, readPublicEvent } from "@/lib/events/registration-server";
import { projectCalendarEvent } from "@/lib/events/calendar";
import { IntakeError, persistIntakeOnce } from "@/lib/leads/public-intake-idempotency";

const event = {
  id: 1, slug: "january-lecture", title: "Январская лекция",
  category: "culture", status: "published", venue: "Тестовая площадка",
  startDate: "2027-01-05T04:00:00.000Z", endDate: "2027-01-05T05:00:00.000Z",
  price: "500 ₽", description: "Материал для проверки", hasApplicationForm: true,
  isPast: true, // stale stored flag deliberately ignored
};
const now = new Date("2027-01-05T03:00:00.000Z");

test("existing CMS opt-in is explicit, editable and defaults false without schema changes", () => {
  const flag = Events.fields.find(field => "name" in field && field.name === "hasApplicationForm");
  assert(flag && flag.type === "checkbox");
  assert.equal(flag.defaultValue, false);
  assert.notEqual(flag.admin?.hidden, true);
});

test("registration requires published, valid, upcoming explicitly opted-in event, not stale isPast", () => {
  assert(canRegisterForEvent(event, now));
  assert(canRegisterForEvent(event, new Date("2027-01-05T04:30:00Z")));
  assert(!canRegisterForEvent(event, new Date("2027-01-05T05:00:00Z")));
  assert(eventIsUpcoming({ ...event, hasApplicationForm: false }, now));
  for (const patch of [{ hasApplicationForm: false }, { hasApplicationForm: undefined }, { status: "draft" }, { status: "hidden" }, { startDate: "invalid" }, { startDate: "2027-01-05T02:00:00Z", endDate: "2027-01-05T01:00:00Z" }]) {
    assert(!canRegisterForEvent({ ...event, ...patch }, now));
  }
  assert.equal(eventDateTimeLabel(projectCalendarEvent(event)!), "5 января, 12:00 - 13:00");
});

test("poster projection uses only public registered route originals, not private metadata or derivatives", () => {
  const media = { id: 1, visibility: "public", url: "/media/poster.jpg", alt: "Афиша", width: 1080, height: 1920, sourceReference: "PRIVATE PATH", sizes: { hero: { url: "/media/hero.jpg" } } };
  const poster = publicEventPoster(media, event.title);
  assert.deepEqual(poster, { url: "/api/media/file/poster.jpg", alt: "Афиша", width: 1080, height: 1920 });
  for (const patch of [{ visibility: "private" }, { visibility: undefined }, { url: "https://external.invalid/poster.jpg" }, { url: "//external.invalid/poster.jpg" }, { url: "/media/pending-poster.jpg" }, { url: "/%6dedia/poster.jpg" }, { url: "/media/poster.jpg?secret=x" }, { url: "/media/a/b.jpg" }]) {
    assert.equal(publicEventPoster({ ...media, ...patch }, event.title), null);
  }
  assert.equal(publicEventPoster(7, event.title), null);
});

test("registration link contains canonical slug and distinct source only; no client title or booking promise", () => {
  for (const source of ["event-register-list", "event-register-detail"] as const) {
    const url = new URL(eventRegistrationHref(event.slug, source), "https://example.invalid");
    assert.equal(url.pathname, "/contact");
    assert.equal(url.searchParams.get("intent"), "event");
    assert.equal(url.searchParams.get("slug"), event.slug);
    assert.equal(url.searchParams.get("sourceBlock"), source);
    assert.equal(url.searchParams.get("sourceTitle"), null);
    assert.equal(url.hash, "#lead-form");
    assert(isEventRegistrationSource(source));
  }
  assert(!isEventRegistrationSource("event-detail"));
  assert.throws(() => eventRegistrationHref("../other", "event-register-list"), /Invalid/);
});

test("server lookup enforces public ACL, canonical event identity, current open flag and propagates query failure", async () => {
  const fake = (doc: object | null) => ({
    find: async (options: Record<string, unknown>) => {
      assert.equal(options.collection, "events");
      assert.equal(options.overrideAccess, false);
      assert.deepEqual(options.where, { and: [{ slug: { equals: event.slug } }, { status: { equals: "published" } }] });
      return { docs: doc ? [doc] : [] };
    },
  }) as unknown as Payload;
  const ctx = await readEventRegistration(fake(event), event.slug, now);
  assert.deepEqual(ctx, { slug: event.slug, title: event.title, dateLabel: "5 января, 12:00 - 13:00", venue: event.venue, address: null, price: event.price });
  assert.equal(await readEventRegistration(fake({ ...event, hasApplicationForm: false }), event.slug, now), null);
  assert.equal(await readEventRegistration(fake(event), event.slug, new Date("2027-01-05T05:00:00Z")), null);
  assert.equal(await readPublicEvent(fake({ ...event, slug: "other" }), event.slug), null);
  assert.equal(await readPublicEvent(fake(null), event.slug), null);
  await assert.rejects(readEventRegistration({ find: async () => { throw Error("unavailable"); } } as unknown as Payload, event.slug, now), /unavailable/);
});

test("optional new-write guard rejects legacy registration before any lead create, generic intake unchanged", async () => {
  let count = 0, guards = 0;
  const create = async () => ({ id: ++count });
  const good = await persistIntakeOnce(null, create, async () => { guards++; });
  assert.deepEqual(good, { lead: { id: 1 }, idempotency: "legacy" });
  assert.equal(guards, 1);
  await assert.rejects(persistIntakeOnce(null, create, async () => { throw new IntakeError(410); }), (error: unknown) => error instanceof IntakeError && error.status === 410);
  assert.equal(count, 1);
  assert.deepEqual(await persistIntakeOnce(null, create), { lead: { id: 2 }, idempotency: "legacy" });
});
