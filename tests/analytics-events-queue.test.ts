import assert from "node:assert/strict";
import test from "node:test";
import {
  trackAnalyticsEvent,
  analyticsPageUrl,
  METRIKA_ID,
  type AnalyticsParams,
} from "../lib/analytics-events";

test("manual page views drop arbitrary queries, hashes and unsafe UTM", () => {
  assert.equal(analyticsPageUrl("https://example.test/contact?utm_source=guide&utm_term=a%40b.test&contact=private#lead"), "https://example.test/contact?utm_source=guide");
});

type TestAnalyticsWindow = Window & {
  dataLayer: Record<string, unknown>[];
  __irkportalPendingMetrikaGoals?: Array<{
    id: number;
    goal: string;
    params: Record<string, string | number | boolean>;
  }>;
  __irkportalFlushMetrikaQueue?: () => void;
  ym?: (id: number, method: string, goal: string, params?: object) => void;
};

test("early goals flush once after Metrika initializes without duplicating dataLayer events", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const dispatched: Event[] = [];
  const calls: Array<[number, string, string, object?]> = [];
  let consent = "no";
  const testWindow = {
    localStorage: { getItem: () => consent },
    location: { pathname: "/map" },
    dataLayer: [],
    dispatchEvent(event: Event) {
      dispatched.push(event);
      return true;
    },
  } as unknown as TestAnalyticsWindow;

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: testWindow,
  });

  try {
    trackAnalyticsEvent("lead_form_success");
    assert.equal(dispatched.length, 0);
    assert.equal(Object.hasOwn(testWindow, "__irkportalPendingMetrikaGoals"), false);
    consent = "yes";
    trackAnalyticsEvent("lead_form_success", {
      sourceType: "routes",
      name: "must not leave the browser",
      cta: "8 904 130 48 02",
    } as unknown as AnalyticsParams);

    assert.equal(dispatched.length, 2);
    assert.equal(testWindow.dataLayer.length, 1);
    assert.equal(testWindow.dataLayer[0]?.event, "lead_form_success");
    assert.equal(testWindow.dataLayer[0]?.cta, undefined);
    assert.equal(testWindow.__irkportalPendingMetrikaGoals?.length, 1);
    assert.equal(
      testWindow.__irkportalPendingMetrikaGoals?.[0]?.goal,
      "lead_form_success"
    );
    assert.equal(
      JSON.stringify(testWindow.__irkportalPendingMetrikaGoals).includes("must not leave"),
      false
    );

    testWindow.ym = (id, method, goal, params) => {
      calls.push([id, method, goal, params]);
    };
    testWindow.__irkportalFlushMetrikaQueue?.();
    testWindow.__irkportalFlushMetrikaQueue?.();

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.[0], METRIKA_ID);
    assert.equal(calls[0]?.[1], "reachGoal");
    assert.equal(calls[0]?.[2], "lead_form_success");
    assert.equal(testWindow.__irkportalPendingMetrikaGoals?.length, 0);
    assert.equal(testWindow.dataLayer.length, 1);

    trackAnalyticsEvent("lead_form_success", { sourceType: "routes" });
    assert.equal(calls.length, 2);
    assert.equal(testWindow.dataLayer.length, 2);
  } finally {
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
});
