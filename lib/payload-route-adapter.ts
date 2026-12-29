import { catalogPublicMedia } from "@/lib/catalog-card-media";
import type { EditorialCardMedia } from "@/components/visual/editorial-card";
import type { Route, RouteDifficulty, RouteFormat, RouteFilterId } from "@/lib/data/routes";
import type { RouteCategory } from "@/types/map";
import {
  getPublicRouteGeometry,
  publicDistanceKm,
} from "@/lib/route-geometry/service";
import { normalizeLineString } from "@/lib/route-geometry/coordinates";
import type { RouteGeometryFields, RoutePointInput } from "@/lib/route-geometry/types";
import { toUnknownRecord } from "@/lib/unknown-record";
import { formatPublicTextFields, formatRussianText } from "@/lib/typography/russian";
import { normalizePublicHttpsUrl } from "@/lib/contact-display";

type MediaRef = { url?: string; alt?: string } | string | null | undefined;

type RoutePointDoc = {
  id?: string;
  title?: string;
  lat?: number;
  lng?: number;
  description?: string;
  descriptionVerbatim?: boolean;
  editorialNote?: string;
  editorialNoteSource?: string;
  whatToNotice?: string;
  timeOnSite?: string;
  image?: MediaRef;
  order?: number;
  published?: boolean;
};

type RouteDoc = {
  recommended?: boolean;
  id: string;
  slug: string;
  title: string;
  description?: string;
  fullDescription?: string;
  category?: RouteCategory;
  type?: "free" | "paid";
  format?: RouteFormat;
  price?: number;
  duration?: number;
  distance?: number;
  difficulty?: RouteDifficulty;
  tags?: Array<{ tag?: string } | string>;
  cover?: MediaRef;
  coverMedia?: EditorialCardMedia;
  coverUrl?: string;
  pointsCount?: number;
  /** Provenance of the already public-filtered raw rows, before DTO defaults. */
  atlasSourceComplete?: boolean;
  offlineSourceComplete?: boolean;
  routePoints?: RoutePointDoc[];
  geoLine?: { type?: string; coordinates?: [number, number][] };
  routeGeometry?: RouteGeometryFields | null;
  seo?: { title?: string; description?: string };
  status?: string;
  isSelfGuided?: boolean;
  isGuidedAvailable?: boolean;
  isCorporateAvailable?: boolean;
  priceLabel?: string;
  bookingCta?: string;
  bookingDescription?: string;
  experienceType?: string;
};

function mediaUrl(ref: MediaRef): string | undefined {
  if (!ref) return undefined;
  if (typeof ref === "string") return ref;
  return ref.url;
}

function normalizeTags(tags: RouteDoc["tags"]): string[] {
  if (!tags?.length) return [];
  return tags.map((t) => (typeof t === "string" ? t : t.tag ?? "")).filter(Boolean);
}

function tagMatches(tags: string[], needles: string[]): boolean {
  const lower = tags.map((t) => t.toLowerCase());
  return needles.some((n) => lower.some((t) => t.includes(n)));
}

/** Derive catalog filter tags from route fields — mirrors DEMO_ROUTES logic. */
export function computeRouteFilters(doc: RouteDoc): RouteFilterId[] {
  const filters = new Set<RouteFilterId>();
  const routeType = doc.type ?? "free";
  filters.add(routeType);

  const format = doc.format ?? "walking";
  if (format === "walking" || format === "author" || format === "gastro") {
    filters.add("walking");
  }
  if (format === "gastro") filters.add("gastro");
  if (format === "baikal") filters.add("baikal-nearby");

  const duration = doc.duration ?? 90;
  if (duration > 0 && duration <= 150) filters.add("1-2h");
  if (duration >= 240) filters.add("half-day");

  const category = doc.category ?? "history";
  if (category === "architecture" || category === "wooden") {
    filters.add("architecture");
  }
  if (
    category === "history" ||
    category === "decembrists" ||
    category === "soviet"
  ) {
    filters.add("history");
  }
  if (category === "gastronomy") filters.add("gastro");
  if (category === "hidden") filters.add("locals");

  const tags = normalizeTags(doc.tags);
  if (tagMatches(tags, ["первое", "первый", "знакомство", "first"])) {
    filters.add("first-visit");
  }
  if (tagMatches(tags, ["местн", "локал", "двор"])) {
    filters.add("locals");
  }
  if (tagMatches(tags, ["гастро", "еда", "кофе"])) {
    filters.add("gastro");
  }
  if (tagMatches(tags, ["байкал", "baikal"])) {
    filters.add("baikal-nearby");
  }

  const experienceType = doc.experienceType;
  if (experienceType === "first-visit") filters.add("first-visit");
  if (experienceType === "gastro") filters.add("gastro");
  if (experienceType === "baikal") filters.add("baikal-nearby");
  if (experienceType === "corporate") {
    // corporate is handled via isCorporateAvailable on ExperienceItem
  }

  return [...filters];
}

export function payloadRouteToRoute(doc: RouteDoc): Route {
  const publishedPoints = (doc.routePoints ?? [])
    .filter((p) => p.published !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const pointInputs: RoutePointInput[] = publishedPoints.map((p) => ({
    lat: p.lat ?? 0,
    lng: p.lng ?? 0,
    order: p.order,
    title: p.title,
    published: p.published,
  }));

  const publicGeo = getPublicRouteGeometry({
    routeGeometry: doc.routeGeometry,
    routePoints: pointInputs,
    legacyGeoLine: normalizeLineString(doc.geoLine),
  });

  const routeLine =
    publicGeo.showRouteLine ? ((publicGeo.geometry?.coordinates as [number, number][] | undefined) ?? []) : [];

  const mapCategory = doc.category ?? "history";
  const routeType = doc.type ?? "free";

  const distanceKm =
    publicGeo.distanceMeters && publicGeo.distanceMeters > 0
      ? publicDistanceKm(publicGeo)
      : (doc.distance ?? 0);

  const durationMinutes =
    publicGeo.durationMinutesMax && publicGeo.durationMinutesMax > 0
      ? publicGeo.durationMinutesMax
      : (doc.duration ?? 90);

  const formatted = formatPublicTextFields<Route>({
    id: String(doc.id),
    slug: doc.slug,
    title: doc.title,
    recommended: doc.recommended === true,
    description: doc.description ?? "",
    fullDescription: doc.fullDescription ?? doc.description ?? "",
    format: doc.format ?? "walking",
    mapCategory,
    type: routeType,
    price: doc.price,
    duration: durationMinutes,
    distance: distanceKm,
    pointsCount: doc.pointsCount ?? publishedPoints.length,
    atlasSourceComplete: doc.atlasSourceComplete === true,
    offlineSourceComplete: doc.offlineSourceComplete === true,
    difficulty: doc.difficulty ?? "medium",
    tags: normalizeTags(doc.tags),
    filters: computeRouteFilters(doc),
    coverImage: mediaUrl(doc.cover) ?? doc.coverUrl,
    coverMedia: doc.coverMedia,
    routeLine,
    geometry: {
      source: publicGeo.source,
      status: publicGeo.status,
      distanceMeters: publicGeo.distanceMeters,
      durationMinutesMin: publicGeo.durationMinutesMin,
      durationMinutesMax: publicGeo.durationMinutesMax,
      showRouteLine: publicGeo.showRouteLine,
      lineColor: publicGeo.lineColor,
      vertexCount: publicGeo.vertexCount,
      markersOnly: publicGeo.markersOnly,
    },
    points: publishedPoints.map((p, i) => ({
      id: p.id ?? `point-${i}`,
      order: p.order ?? i + 1,
      title: p.title ?? "",
      description: p.description ?? "",
      descriptionVerbatim: p.descriptionVerbatim === true || undefined,
      editorialNote: p.editorialNote?.trim() ? formatRussianText(p.editorialNote) : undefined,
      editorialNoteSource: p.editorialNote?.trim() ? normalizePublicHttpsUrl(p.editorialNoteSource) : undefined,
      whatToNotice: p.whatToNotice ?? "",
      time: p.timeOnSite,
      coordinates: { lat: p.lat ?? 0, lng: p.lng ?? 0 },
      image: mediaUrl(p.image),
    })),
    isSelfGuided: doc.isSelfGuided !== false,
    isGuidedAvailable: doc.isGuidedAvailable !== false,
    isCorporateAvailable: Boolean(doc.isCorporateAvailable),
    priceLabel: doc.priceLabel,
    bookingCta: doc.bookingCta,
    bookingDescription: doc.bookingDescription,
    experienceType:
      doc.experienceType && doc.experienceType.length > 0
        ? (doc.experienceType as Route["experienceType"])
        : undefined,
  });
  // Only the explicitly approved point body bypasses typography. The native row
  // and other projected fields (title, whatToNotice, editorial note) remain unchanged.
  return { ...formatted, points: formatted.points.map((point, index) =>
    publishedPoints[index].descriptionVerbatim === true
      ? { ...point, description: publishedPoints[index].description ?? "" }
      : point,
  ) };
}

export function payloadRouteToRouteDocument(input: object): RouteDoc {
  const raw = toUnknownRecord(input);
  const stringValue = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;
  const numberValue = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;
  const booleanValue = (value: unknown): boolean | undefined =>
    typeof value === "boolean" ? value : undefined;
  const categories: readonly RouteCategory[] = [
    "architecture", "gastronomy", "history", "decembrists", "wooden", "hidden", "soviet", "night",
  ];
  const formats: readonly RouteFormat[] = ["walking", "gastro", "author", "baikal"];
  const difficulties: readonly RouteDifficulty[] = ["easy", "medium", "hard"];
  const routeTypes = ["free", "paid"] as const;
  const parseMedia = (value: unknown): MediaRef => {
    if (typeof value === "string") return value;
    if (!value || typeof value !== "object") return undefined;
    const media = toUnknownRecord(value);
    return {
      url: stringValue(media.url),
      alt: stringValue(media.alt),
    };
  };
  const geometryValue = raw.routeGeometry;
  let routeGeometry: RouteGeometryFields | null | undefined;
  if (geometryValue && typeof geometryValue === "object") {
    const geometry = toUnknownRecord(geometryValue);
    const sources: readonly RouteGeometryFields["activeSource"][] = [
      "manual", "yandex_api", "fallback", "none", null,
    ];
    const statuses: readonly RouteGeometryFields["status"][] = [
      "draft", "active", "needs_review", "error", "archived", null,
    ];
    const activeSource = stringValue(geometry.activeSource);
    const status = stringValue(geometry.status);
    routeGeometry = {
      activeSource: sources.find((value) => value === activeSource) ?? null,
      status: statuses.find((value) => value === status) ?? null,
      showRouteLine: booleanValue(geometry.showRouteLine),
      routeLineColor: stringValue(geometry.routeLineColor),
      manualGeometry: normalizeLineString(geometry.manualGeometry),
      apiGeometry: normalizeLineString(geometry.apiGeometry),
      fallbackGeometry: normalizeLineString(geometry.fallbackGeometry),
      distanceMeters: numberValue(geometry.distanceMeters),
      durationMinutesMin: numberValue(geometry.durationMinutesMin),
      durationMinutesMax: numberValue(geometry.durationMinutesMax),
      provider: stringValue(geometry.provider),
      providerRequestHash: stringValue(geometry.providerRequestHash),
      providerRawResponse: geometry.providerRawResponse,
      pointsFingerprint: stringValue(geometry.pointsFingerprint),
      geometryUpdatedAt: stringValue(geometry.geometryUpdatedAt),
      geometryReviewedAt: stringValue(geometry.geometryReviewedAt),
      lastError: stringValue(geometry.lastError),
    };
  }
  const rawPoints = Array.isArray(raw.routePoints) ? raw.routePoints : [];
  const routePoints: RoutePointDoc[] = rawPoints.flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const point = toUnknownRecord(value);
    const lat = numberValue(point.lat);
    const lng = numberValue(point.lng);
    if (lat === undefined || lng === undefined) return [];
    return [{
      id: stringValue(point.id),
      title: stringValue(point.title),
      lat,
      lng,
      description: stringValue(point.description),
      descriptionVerbatim: booleanValue(point.descriptionVerbatim),
      editorialNote: stringValue(point.editorialNote),
      editorialNoteSource: stringValue(point.editorialNoteSource),
      whatToNotice: stringValue(point.whatToNotice),
      timeOnSite: stringValue(point.timeOnSite),
      image: parseMedia(point.image),
      order: numberValue(point.order),
      published: booleanValue(point.published),
    }];
  });
  const rawSeo = raw.seo && typeof raw.seo === "object" ? toUnknownRecord(raw.seo) : {};
  const category = categories.find((value) => value === raw.category);
  const format = formats.find((value) => value === raw.format);
  const difficulty = difficulties.find((value) => value === raw.difficulty);
  const routeType = routeTypes.find((value) => value === raw.type);
  // The anonymous read hook has already redacted private rows and adjusted any
  // public count. Never infer completeness from the projected/defaulted list.
  // A false flag describes only missing/invalid public provenance, not hidden rows.
  const publicIds = new Set<string>();
  const publicOrders = new Set<number>();
  const atlasSourceComplete =
    Array.isArray(raw.routePoints) &&
    Number.isSafeInteger(raw.pointsCount) && raw.pointsCount === rawPoints.length &&
    rawPoints.length === routePoints.length &&
    format !== undefined && raw.isSelfGuided === true &&
    rawPoints.every((value) => {
      if (!value || typeof value !== "object") return false;
      const point = toUnknownRecord(value);
      const id = stringValue(point.id);
      const order = numberValue(point.order);
      if ((point.published !== true && point.published !== null) ||
          !id || id.trim() !== id || !id.trim() || /^point-\d+$/.test(id) || publicIds.has(id) ||
          order === undefined || !Number.isSafeInteger(order) || order < 1 || publicOrders.has(order) ||
          numberValue(point.lat) === undefined || numberValue(point.lng) === undefined) return false;
      publicIds.add(id);
      publicOrders.add(order);
      return true;
    });
  const tags: NonNullable<RouteDoc["tags"]> = [];
  if (Array.isArray(raw.tags)) {
    for (const value of raw.tags as unknown[]) {
      if (typeof value === "string") tags.push(value);
      else if (value && typeof value === "object") {
        const tag = stringValue(toUnknownRecord(value).tag);
        if (tag) tags.push({ tag });
      }
    }
  }
  return {
    id: String(raw.id ?? ""),
    slug: stringValue(raw.slug) ?? "",
    title: stringValue(raw.title) ?? "",
    recommended: raw.recommended === true,
    description: stringValue(raw.description),
    fullDescription: stringValue(raw.fullDescription),
    category,
    type: routeType,
    format,
    price: numberValue(raw.price),
    duration: numberValue(raw.duration),
    distance: numberValue(raw.distance),
    difficulty,
    tags: tags.length ? tags : undefined,
    cover: parseMedia(raw.cover),
    coverMedia: catalogPublicMedia(raw.cover, raw.cardPresentation),
    coverUrl: stringValue(raw.coverUrl),
    pointsCount: numberValue(raw.pointsCount),
    atlasSourceComplete,
    offlineSourceComplete: atlasSourceComplete && raw.type === "free" && raw.status === "published",
    routePoints,
    geoLine: (() => {
      const line = normalizeLineString(raw.geoLine);
      if (!line) return undefined;
      const coordinates: [number, number][] = line.coordinates.flatMap((point) =>
        point.length >= 2 ? [[point[0], point[1]]] : []
      );
      return { type: "LineString", coordinates };
    })(),
    routeGeometry,
    seo: {
      title: stringValue(rawSeo.title),
      description: stringValue(rawSeo.description),
    },
    status: stringValue(raw.status),
    isSelfGuided: booleanValue(raw.isSelfGuided),
    isGuidedAvailable: booleanValue(raw.isGuidedAvailable),
    isCorporateAvailable: booleanValue(raw.isCorporateAvailable),
    priceLabel: stringValue(raw.priceLabel),
    bookingCta: stringValue(raw.bookingCta),
    bookingDescription: stringValue(raw.bookingDescription),
    experienceType: stringValue(raw.experienceType),
  };
}

export function isPublishedRoute(doc: object): boolean {
  return toUnknownRecord(doc).status === "published";
}
