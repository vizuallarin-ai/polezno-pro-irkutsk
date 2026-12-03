import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  trackAnalyticsEvent,
  type AnalyticsParams,
} from "../lib/analytics-events";

test("Metrika bootstrap flushes through the browser global", () => {
  const source = readFileSync(
    new URL("../components/analytics/yandex-metrika.tsx", import.meta.url),
    "utf8"
  );

  assert.match(source, /window\.__irkportalFlushMetrikaQueue/);
  assert.doesNotMatch(source, /\bm\.__irkportalFlushMetrikaQueue/);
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
  const testWindow = {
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
    trackAnalyticsEvent("lead_form_success", {
      sourceType: "routes",
      name: "must not leave the browser",
    } as unknown as AnalyticsParams);

    assert.equal(dispatched.length, 2);
    assert.equal(testWindow.dataLayer.length, 1);
    assert.equal(testWindow.dataLayer[0]?.event, "lead_lead_form_success");
    assert.equal(testWindow.__irkportalPendingMetrikaGoals?.length, 1);
    assert.equal(
      testWindow.__irkportalPendingMetrikaGoals?.[0]?.goal,
      "lead_lead_form_success"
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
    assert.equal(calls[0]?.[0], 109995467);
    assert.equal(calls[0]?.[1], "reachGoal");
    assert.equal(calls[0]?.[2], "lead_lead_form_success");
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
