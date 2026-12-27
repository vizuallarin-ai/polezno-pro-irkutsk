import test from "node:test";
import assert from "node:assert/strict";
import { additionalExperienceSelections, PRIMARY_EXPERIENCE_FILTERS, routeCatalogContext, shouldShowGuidedCrossLink } from "../lib/route-catalog-presentation";
import { EXPERIENCE_FILTERS } from "../lib/data/experiences";

test("the guided and independent entry points have truthful, distinct headings", () => {
  assert.equal(routeCatalogContext("guided")?.title, "Экскурсии с гидом");
  assert.equal(routeCatalogContext("self-guided")?.title, "Готовые маршруты");
  assert.equal(routeCatalogContext("self-guided")?.eyebrow, "Самостоятельные прогулки");
  assert.equal(routeCatalogContext("guided")?.eyebrow, undefined);
  assert.notEqual(routeCatalogContext("guided")?.intro, routeCatalogContext("self-guided")?.intro);
  assert.equal(routeCatalogContext("all"), null);
  assert.equal(routeCatalogContext("history"), null);
});

test("mobile optional summary never loses a real active filter and counts the duration separately", () => {
  assert.deepEqual(PRIMARY_EXPERIENCE_FILTERS, ["all", "guided", "self-guided"]);
  EXPERIENCE_FILTERS.forEach(({ id, label }) => {
    const isOptional = !PRIMARY_EXPERIENCE_FILTERS.includes(id);
    assert.deepEqual(additionalExperienceSelections(id, "short"), {
      formatLabel: isOptional ? label : null, timeLabel: "До 2 часов", count: isOptional ? 2 : 1,
    });
    assert.equal(additionalExperienceSelections(id, "").count, isOptional ? 1 : 0);
  });
  assert.equal(additionalExperienceSelections("all", "unrecognized").count, 0);
  assert.equal(additionalExperienceSelections("all", "long").timeLabel, "Более 2 часов");
});

test("remove duplicate guide CTA only for the all catalog without narrowing", () => {
  assert.equal(shouldShowGuidedCrossLink("all", "", "", true), false);
  assert.equal(shouldShowGuidedCrossLink("guided", "", "", true), false);
  assert.equal(shouldShowGuidedCrossLink("self-guided", "", "", true), true);
  assert.equal(shouldShowGuidedCrossLink("all", "query", "", true), true);
  assert.equal(shouldShowGuidedCrossLink("all", "", "short", true), true);
  assert.equal(shouldShowGuidedCrossLink("history", "", "", true), true);
  assert.equal(shouldShowGuidedCrossLink("self-guided", "", "", false), false);
});
