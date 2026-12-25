import assert from "node:assert/strict";
import test from "node:test";
import { payloadRouteToRouteDocument, payloadRouteToRoute } from "../lib/payload-route-adapter";
import { routeToMapRoute } from "../lib/route-adapters";

test("free native route with nine published landmarks keeps text and hides unverified geometry", () => {
  const points = Array.from({length: 9}, (_, i) => ({ id: String(i+1), title: "Landmark " + (i+1), order: i+1, lat: 52.28 + i/1000, lng: 104.28 + i/1000, description: "First paragraph\n\nSecond paragraph", published: true }));
  const r = payloadRouteToRoute(payloadRouteToRouteDocument({
    id: 1, slug: "synthetic", title: "Synthetic walk", type: "free", duration: 90,
    distance: null, isSelfGuided: true, isGuidedAvailable: false, isCorporateAvailable: false,
    routePoints: [...points, { ...points[0], id: "hidden", published: false }],
    routeGeometry: {activeSource: "none", showRouteLine: false}
  }));
  assert.equal(r.duration, 90); assert.equal(r.distance, 0); assert.equal(r.points.length, 9);
  assert.equal(r.points[0].description, points[0].description);
  assert.equal(r.isGuidedAvailable, false); assert.equal(r.isCorporateAvailable, false);
  assert.equal(r.coverImage, undefined); assert.deepEqual(r.routeLine, []);
  assert.equal(r.geometry?.markersOnly, true);
  const map = routeToMapRoute(r);
  assert.equal(map.geoLine, undefined); assert.equal(map.places?.length, 9);
});

