import {projectNativeArticleCard,type ArticleCardMaterial} from "@/lib/article-card-presentation";
import {catalogPublicMedia} from "@/lib/catalog-card-media";
import type {CardPresentation} from "@/lib/card-presentation";
import { eventListSummary } from "@/lib/events/editorial";
import { canRegisterForEvent } from "@/lib/events/registration";
import { homePreviewText } from "./home-preview";
import { placementDecision, type FreshnessPlacement } from "./placement";
import { pressArchiveAnchor } from "@/lib/press-archive-anchor";
import { readSourceMarkFrame, sourceMarkId, type SourceMarkFrame } from "@/lib/press-source-mark-frame";
import { addCalendarDays, irkutskDay, irkutskMidnight, parseEventInstant, projectCalendarEvent } from "@/lib/events/calendar";
import { isCmsDocPublicReady } from "@/lib/content-readiness";
import { classifyMediaPath } from "@/lib/media-file-barrier";
import { publishedPassportMedia, pressCivilDay, type PassportMedia } from "@/lib/passport-media";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";
import { isReadyRouteDoc } from "@/lib/routes";
import { publicMediaSignal } from "@/lib/search/media";
import { isValidSlug } from "@/lib/slug";
import type {PhotoDayCredit} from "./photo-day";

const DAY = 86_400_000;
export const FRESHNESS_POLICY = { editorialDays: 7, eventDays: 30, total: 8, perKind: 3 } as const;
export type FreshKind = "event" | "article" | "press" | "route" | "photo-day";
export type FreshMedia = { id?: number; url: string; alt: string; width?: number; height?: number; caption?: string;presentation?:CardPresentation };
export type FreshCard = {
  key: string;
  kind: FreshKind;
  scope: "irkutsk-baikal";
  title: string;
  subtitle?: string;
  summary?: string;
  canonicalHref: string;
  dateKind: "event" | "published" | "announcement";
  date: string;
  eventEnd?: string;
  /** True only for a native registration CTA admitted by the server; not seat availability. */
  registrationAvailable?: true;
  /** Explicit editorial timestamp for the home event preview; never inferred from its schedule. */
  announcementAt?: string;
  venue?: string;
  address?: string;
  price?: string;
  sourceName?: string;
  originalHref?: string;
  media?: FreshMedia;
  articlePresentation?: ArticleCardMaterial;
  sourceMark?: FreshMedia;
  sourceMarkFrame?: SourceMarkFrame;
  important?: boolean;
  photoCredit?: PhotoDayCredit;
};
export type SourceState = "ready" | "limited" | "unavailable" | "deferred";
export type FreshCandidate = FreshCard & { pinOrder?: number };
export type FreshSource = { kind: FreshKind; state: SourceState; cards: FreshCandidate[] };
export type FreshnessResult = {
  state: "ready" | "partial" | "unavailable";
  sources: Record<FreshKind, SourceState>;
  cards: FreshCard[];
};
type Row = Record<string, unknown>;
const record = (raw: unknown): Row | undefined => raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Row : undefined;
const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : undefined;
const summary = (value: unknown) => {
  const clean = text(value); if (!clean) return;
  const chars = Array.from(clean);
  return chars.length > 260 ? chars.slice(0, 260).join("").trimEnd() + "…" : clean;
};
const identity = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : undefined;
const safeSlug = (value: unknown) => typeof value === "string" && isValidSlug(value) ? value : undefined;
// Current sources are single-portal native records. Explicit incompatible future scope never leaks in.
const inPortal = (row: Row) => row.cityScope == null || row.cityScope === "irkutsk" || row.cityScope === "baikal" || row.cityScope === "irkutsk-baikal";
const publicDimensions = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

function media(raw: unknown, requireIdentity: boolean): FreshMedia | undefined {
  const r = record(raw);
  if (!r || r.visibility !== "public" || (requireIdentity && !publicMediaSignal(r))) return;
  const url = text(r.url);
  if (!url || !url.startsWith("/") || url.startsWith("//") || /[?#\\]/u.test(url)) return;
  const target = classifyMediaPath(url);
  if (target.kind !== "managed" || (typeof r.filename === "string" && r.filename !== target.filename)) return;
  return { url: target.nativePath, alt: text(r.alt) ?? "", width: publicDimensions(r.width), height: publicDimensions(r.height), caption: text(r.caption) };
}
// An explicit unresolved/denied relationship must not be converted to a misleading text-only card.
function publicRelations(row: Row, cover: "cover" | "coverImage") {
  const refs = [row[cover], record(row.seo)?.image];
  return refs.every(ref => ref == null || Boolean(media(ref, true)));
}
/** Today and the preceding six Irkutsk calendar dates; eighth day drops at local midnight. */
export function editorialWindowStart(now:Date):string {
  return irkutskMidnight(addCalendarDays(irkutskDay(now),1-FRESHNESS_POLICY.editorialDays));
}
function recentPublication(value: unknown, now: Date, civil: boolean, archive = false): string | undefined {
  const parsed = parseEventInstant(value);
  if (!parsed || typeof value !== "string" || !Number.isFinite(now.getTime())) return;
  if (civil) {
    const day = irkutskDay(parsed.ms);
    const today = irkutskDay(now);
    return day <= today && (archive || day >= addCalendarDays(today, 1-FRESHNESS_POLICY.editorialDays)) ? day : undefined;
  }
  return parsed.ms <= now.getTime() && (archive || parsed.ms >= Date.parse(editorialWindowStart(now))) ? value : undefined;
}
export function eventWindow(now: Date) {
  const day = irkutskDay(now);
  return { start: irkutskMidnight(day), end: new Date(now.getTime() + FRESHNESS_POLICY.eventDays * DAY).toISOString() };
}
export function freshEvent(raw: unknown, now: Date, placement?: FreshnessPlacement | null, archive = false): FreshCandidate | undefined {
  const decision=placementDecision(placement,now); if(decision.hidden)return;
  const r = record(raw);
  if (!r || !Number.isFinite(now.getTime()) || !inPortal(r) || r.status !== "published" || !publicRelations(r, "coverImage")) return;
  // Future explicit lifecycle flags (if present) may narrow, never widen, native publication.
  if (r.cancelled === true || r.postponed === true || r.eventStatus === "cancelled" || r.eventStatus === "postponed") return;
  const id = identity(r.id), slug = safeSlug(r.slug);
  const event = projectCalendarEvent(r);
  const start = parseEventInstant(r.startDate);
  const end = parseEventInstant(r.endDate);
  if (!id || !slug || !event || !start || (r.endDate != null && (!end || end.ms < start.ms))) return;
  const endExclusive = end ? (end.dateOnly ? Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(end.ms), 1))) : end.ms)
    : start.dateOnly ? Date.parse(irkutskMidnight(addCalendarDays(irkutskDay(start.ms), 1))) : null;
  const at = now.getTime(), horizon = Date.parse(eventWindow(now).end);
  if (!Number.isFinite(at) || (!archive && start.ms >= horizon) || (endExclusive === null ? start.ms < at : endExclusive <= at)) return;
  return { key: "event:" + id, kind: "event", scope: "irkutsk-baikal", title: event.title,
    subtitle: text(r.subtitle), summary: eventListSummary(r.description,320)||undefined, canonicalHref: "/events/" + slug, dateKind: "event", date: event.startDate,
    eventEnd: event.endDate ?? undefined, ...(canRegisterForEvent(r,now)?{registrationAvailable:true as const}:{}), ...(!archive&&decision.announcementAt?{announcementAt:decision.announcementAt}:{}), venue: event.venue ?? undefined, address: event.address ?? undefined, price: event.price ?? undefined, media: media(r.coverImage, true), pinOrder:decision.pinOrder };
}
export function freshArticle(raw: unknown, now: Date, placement?: FreshnessPlacement | null, archive = false): FreshCandidate | undefined {
  const decision=placementDecision(placement,now); if(decision.hidden)return;
  const r = record(raw);
  if (!r || !inPortal(r) || r.status !== "published" || r._status !== "published" || !isCmsDocPublicReady("article", r) || !publicRelations(r, "coverImage")) return;
  const native=parseEventInstant(r.publishedAt); if(r.publishedAt!=null&&(!native||native.ms>now.getTime()))return;
  const announcement=recentPublication(decision.announcementAt,now,false,archive);
  const id = identity(r.id), slug = safeSlug(r.slug), title = text(r.title), date = announcement??recentPublication(r.publishedAt, now, false,archive);
  if (!id || !slug || !title || !date) return;
  const articlePresentation=projectNativeArticleCard(r);if(!articlePresentation)return;
  return { key: "article:" + id, kind: "article", scope: "irkutsk-baikal", title, summary: summary(r.excerpt),articlePresentation,
    canonicalHref: "/explore/" + slug, dateKind: announcement?"announcement":"published", date, media: media(r.coverImage, true), pinOrder:decision.pinOrder };
}
/** Explicitly trusted announcement is a separate argument, not an inferred native timestamp.
 * NF1 has no native route announcement field, so the actual server adapter is deferred.
 */
export function freshRoute(raw: unknown, verifiedAnnouncementAt: string | undefined, now: Date, placement?: FreshnessPlacement | null, firstPublishedAt?: string, archive = false): FreshCandidate | undefined {
  const decision=placementDecision(placement,now); if(decision.hidden)return;
  const r = record(raw);
  if (!r || !inPortal(r) || !isReadyRouteDoc(r) || !publicRelations(r, "cover")) return;
  const announcement=recentPublication(decision.announcementAt??verifiedAnnouncementAt,now,false,archive);
  const id = identity(r.id), slug = safeSlug(r.slug), title = text(r.title), date = announcement??recentPublication(firstPublishedAt, now, false,archive);
  if (!id || !slug || !title || !date) return;
  const baseMedia=media(r.cover,true),cardMedia=catalogPublicMedia(r.cover,r.cardPresentation);
  const routeMedia=baseMedia&&cardMedia?.presentation&&baseMedia.url===cardMedia.url?{...baseMedia,id:cardMedia.id,presentation:cardMedia.presentation}:baseMedia;
  return { key: "route:" + id, kind: "route", scope: "irkutsk-baikal", title, summary: summary(r.description),
    canonicalHref: "/map/" + slug, dateKind: announcement?"announcement":"published", date, media: routeMedia, pinOrder:decision.pinOrder };
}
/** Input is the already narrow getPublicPress projection; strict original HTTPS and civil date still required.
 * No privileged raw row is serialized, no external URL fetch. Published status is editorial approval,
 * not a new claim of official partnership or independent verification.
 */
export function freshPress(row: PassportMedia, now: Date, placement?: FreshnessPlacement | null, archive = false): FreshCandidate | undefined {
  const decision=placementDecision(placement,now); if(decision.hidden)return;
  if (!Number.isFinite(now.getTime()) || !inPortal(row as unknown as Row)) return;
  const published = publishedPassportMedia(true, [row])[0];
  if (!published) return;
  const nativeDay=pressCivilDay(published.publishedAt); if(!nativeDay||nativeDay>irkutskDay(now))return;
  const announcement=recentPublication(decision.announcementAt,now,false,archive);
  const title = text(published.title), sourceName = text(published.outlet), date = announcement??recentPublication(nativeDay, now, true,archive);
  const originalHref = publicMediaCreditUrl(published.url);
  if (!title || !sourceName || !date || !originalHref) return;
  const mark=media(published.sourceMark,false),markId=sourceMarkId(published.sourceMark);
  const sourceMark=mark?{...mark,id:markId}:undefined;
  const sourceMarkFrame=mark&&markId?readSourceMarkFrame(published.sourceMarkFrame,markId):undefined;
  const anchor=pressArchiveAnchor(originalHref)!;
  const key = "press:" + anchor;
  return { key, kind: "press", scope: "irkutsk-baikal", title, summary: homePreviewText(text(published.description),360), canonicalHref: "/press#" + anchor,
    dateKind: announcement?"announcement":"published", date, sourceName, originalHref, media: media(published.image, false), sourceMark, sourceMarkFrame, pinOrder:decision.pinOrder };
}
const kinds = ["event", "article", "press", "route", "photo-day"] as const;
const ms = (card: FreshCard) => parseEventInstant(card.date)?.ms ?? 0;
const tie = (a: FreshCard, b: FreshCard) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
const editorial = (a: FreshCard, b: FreshCard) => ms(b) - ms(a) || tie(a, b);
// Dates are editorial publication/announcement clocks, never future event start dates.
// Undated events remain eligible after dated updates, ordered by their actual schedule.
const homeClock = (card: FreshCard) => parseEventInstant(card.dateKind==="event"?card.announcementAt:card.date)?.ms ?? null;
function homeNewest(a:FreshCard,b:FreshCard){
 const aa=homeClock(a),bb=homeClock(b);
 if(aa!==null&&bb!==null)return bb-aa||tie(a,b);
 if(aa!==null)return -1;if(bb!==null)return 1;
 return ms(a)-ms(b)||tie(a,b);
}
/** Deterministic editorial chronology after active pins. Existing eligibility,
 * dedup, cap per kind and total are intentionally retained. */
export function selectFreshness(sources: readonly FreshSource[]): FreshnessResult {
  const states = Object.fromEntries(kinds.map(kind => [kind, sources.find(source => source.kind === kind)?.state ?? "unavailable"])) as Record<FreshKind, SourceState>;
  const active = kinds.filter(kind => states[kind] !== "deferred");
  const state = active.length > 0 && active.every(kind => states[kind] === "unavailable") ? "unavailable"
    : active.some(kind => states[kind] !== "ready") ? "partial" : "ready";
  const eligible = sources.flatMap(source => source.state === "ready" || source.state === "limited"
    ? source.cards.filter(card => card.kind === source.kind && card.scope === "irkutsk-baikal") : []);
  const deduped = new Map<string, FreshCandidate>();
  const seenIds = new Set<string>();
  for (const card of [...eligible].sort((a,b) => tie(a,b) || editorial(a,b) || (a.canonicalHref < b.canonicalHref ? -1 : a.canonicalHref > b.canonicalHref ? 1 : 0))) {
    const key = card.kind === "press" ? "press:" + card.originalHref : card.kind + ":" + card.canonicalHref;
    if (!deduped.has(key) && !seenIds.has(card.key)) { deduped.set(key, card); seenIds.add(card.key); }
  }
  const usable = [...deduped.values()], cap = new Set(usable.map(card => card.kind)).size > 1 ? FRESHNESS_POLICY.perKind : FRESHNESS_POLICY.total;
  const counts = new Map<FreshKind, number>(), cards: FreshCard[] = [], selected = new Set<string>();
  function emit(card: FreshCandidate, important=false) {
    if ((counts.get(card.kind) ?? 0) >= cap || selected.has(card.key)) return false;
    counts.set(card.kind, (counts.get(card.kind) ?? 0) + 1); selected.add(card.key);
    const safe={...card}; delete safe.pinOrder;
    cards.push(important?{...safe,important:true}:safe); return true;
  }
  for(const card of usable.filter(card=>card.pinOrder!=null).sort((a,b)=>a.pinOrder!-b.pinOrder!||tie(a,b))){
    if(cards.length>=2)break; emit(card,true);
  }
  const ordered=usable.filter(card=>!selected.has(card.key)).sort(homeNewest);
  // If dated updates would otherwise occupy every slot, retain one upcoming
  // event in the last slot rather than relabel its schedule as publication.
  for(const card of ordered){
    if(cards.length>=FRESHNESS_POLICY.total)break;
    if(cards.length===FRESHNESS_POLICY.total-1&&!cards.some(c=>c.kind==="event")){
      const event=ordered.find(c=>c.kind==="event"&&!selected.has(c.key));
      if(event&&emit(event))break;
    }
    emit(card);
  }
  return { state, sources: states, cards };
}