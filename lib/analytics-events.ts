/**
 * Typed analytics helper — no PII (name, email, phone, telegram, comments).
 * CustomEvent + dataLayer; optional ym reachGoal when available.
 * Cabinet goals: see docs/metrika-goals.md (EXTERNAL VERIFICATION PENDING).
 */

export type AnalyticsEventName =
  | "passport_version"
  | "passport_catalog"
  | "baikal_interest"
  | "hero_cta_click"
  | "excursion_view"
  | "route_view"
  | "map_interaction"
  | "explore_to_commercial_click"
  | "business_cta_click"
  | "lead_form_start"
  | "lead_form_submit"
  | "lead_form_success"
  | "lead_form_error"
  | "phone_click"
  | "messenger_click"
  | "contact_click"
  | "lead_form_open"
  | "email_click"
  | "cta_click";

/** Legacy lead-form event names — still supported. */
export type LeadAnalyticsEvent =
  | "phone_click"
  | "contact_click"
  | "lead_form_open"
  | "lead_form_submit"
  | "lead_form_success"
  | "lead_form_error"
  | "messenger_click"
  | "email_click"
  | "cta_click";

const SAFE_KEYS = new Set(["sourceType", "sourceSlug", "sourceBlock", "requestType", "pageUrl", "cta", "productType", "intent", "filter", "path"]);
export const CONSENT_KEY = "irkportal-analytics-consent";
export const METRIKA_ID = /^\d+$/.test(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID ?? "109995467")
  ? Number(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID ?? "109995467") : 0;

export function hasAnalyticsConsent(): boolean {
  try { return window.localStorage.getItem(CONSENT_KEY) === "yes"; }
  catch { return false; }
}

const SAFE_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export function analyticsPageUrl(href: string): string {
  const url = new URL(href);
  const original = new URLSearchParams(url.search);
  url.search = "";
  url.hash = "";
  for (const key of SAFE_UTM) {
    const value = original.get(key);
    if (value && /^[a-z0-9_-]{1,60}$/i.test(value) && !/\d{7}/.test(value)) url.searchParams.set(key, value);
  }
  return url.href;
}

export type AnalyticsParams = {
  sourceType?: string;
  sourceTitle?: string;
  sourceSlug?: string;
  sourceBlock?: string;
  requestType?: string;
  pageUrl?: string;
  cta?: string;
  productType?: string;
  intent?: string;
  filter?: string;
  path?: string;
};

export type LeadAnalyticsParams = AnalyticsParams;

type PendingMetrikaGoal = {
  id: number;
  goal: string;
  params: Record<string, string | number | boolean>;
};

type AnalyticsWindow = Window & {
  dataLayer?: Record<string, unknown>[];
  ym?: (id: number, method: string, goal: string, params?: object) => void;
  __irkportalPendingMetrikaGoals?: PendingMetrikaGoal[];
  __irkportalFlushMetrikaQueue?: () => void;
};

const MAX_PENDING_METRIKA_GOALS = 100;

/** Strip accidental PII keys from analytics payloads. */
export function sanitizeAnalyticsParams(
  params: Record<string, unknown>
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (!SAFE_KEYS.has(key)) continue;
    if (value == null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      // Guard: values that look like emails/phones
      if (typeof value === "string") {
        if (!/^[a-zа-яё0-9 _/-]{1,100}$/i.test(value) || /\d{7}/.test(value) || (/^[\d -]+$/.test(value) && value.replace(/\D/g, "").length >= 7)) continue;
        out[key] = value;
      } else {
        out[key] = value;
      }
    }
  }
  return out;
}

function pushToDataLayer(
  eventName: string,
  params: Record<string, string | number | boolean>
): void {
  const w = window as AnalyticsWindow;

  w.dataLayer?.push({ event: eventName, ...params });

  const metrikaId = METRIKA_ID;
  if (typeof w.ym === "function" && metrikaId > 0) {
    try {
      w.ym(metrikaId, "reachGoal", eventName, params);
    } catch {
      // Metrika absent or blocked — never throw
    }
  } else if (metrikaId > 0) {
    const pending = (w.__irkportalPendingMetrikaGoals ??= []);
    if (pending.length < MAX_PENDING_METRIKA_GOALS) {
      pending.push({ id: metrikaId, goal: eventName, params });
    }
    w.__irkportalFlushMetrikaQueue ??= () => {
      if (typeof w.ym !== "function") return;
      const queued = w.__irkportalPendingMetrikaGoals ?? [];
      w.__irkportalPendingMetrikaGoals = [];
      for (const item of queued) {
        try {
          w.ym(item.id, "reachGoal", item.goal, item.params);
        } catch {
          // A blocked or unavailable counter must not affect the user flow.
        }
      }
    };
  }
}

/**
 * Single typed helper for all conversion analytics.
 * Safe without Metrika; never throws; never sends PII.
 */
export function trackAnalyticsEvent(
  event: AnalyticsEventName,
  params: AnalyticsParams = {}
): void {
  if (typeof window === "undefined" || !hasAnalyticsConsent()) return;

  const raw = {
    ...params,
    pageUrl: window.location.pathname,
  };
  const clean = sanitizeAnalyticsParams(raw as Record<string, unknown>);

  window.dispatchEvent(
    new CustomEvent("irkportal:analytics", { detail: { event, ...clean } })
  );

  // Keep the legacy DOM event for existing listeners. Deliver a single goal.
  const leadLegacy: LeadAnalyticsEvent[] = [
    "contact_click",
    "lead_form_open",
    "lead_form_submit",
    "lead_form_success",
    "lead_form_error",
    "messenger_click",
    "email_click",
    "cta_click",
  ];
  if ((leadLegacy as string[]).includes(event)) {
    window.dispatchEvent(
      new CustomEvent("irkportal:lead", { detail: { event, ...clean } })
    );
  }

  pushToDataLayer(event, clean);
}

/** @deprecated Prefer trackAnalyticsEvent — kept for existing call sites */
export function trackLeadEvent(
  event: LeadAnalyticsEvent,
  params: LeadAnalyticsParams = {}
): void {
  trackAnalyticsEvent(event, params);
}

export function leadAnalyticsProps(
  event: LeadAnalyticsEvent,
  params: LeadAnalyticsParams = {}
): Record<string, string> {
  const props: Record<string, string> = { "data-event": event };
  if (params.sourceType) props["data-source-type"] = params.sourceType;
  if (params.sourceTitle) props["data-source-title"] = params.sourceTitle;
  if (params.sourceSlug) props["data-source-slug"] = params.sourceSlug;
  if (params.sourceBlock) props["data-source-block"] = params.sourceBlock;
  if (params.requestType) props["data-request-type"] = params.requestType;
  if (params.cta) props["data-cta"] = params.cta;
  return props;
}
