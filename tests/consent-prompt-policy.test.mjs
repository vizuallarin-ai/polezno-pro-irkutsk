import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  deferAutomaticConsentPrompt,
  isAutomaticConsentPromptDeferred,
  shouldDeferForCoveredForm,
  shouldDeferOnConsentInteraction,
  shouldShowConsentDock,
} from "../components/analytics/consent-prompt-policy.ts";

const auto = { enabled: true, choice: "pending", manualOpen: false, dismissed: false, formCovered: false, autoDeferred: false };

test("pending optional prompt is eligible until actual engagement or existing form guard", () => {
  assert.equal(shouldShowConsentDock(auto), true);
  assert.equal(shouldShowConsentDock({ ...auto, formCovered: true }), false);
  assert.equal(shouldShowConsentDock({ ...auto, dismissed: true }), false);
  assert.equal(shouldShowConsentDock({ ...auto, autoDeferred: true }), false);
});

test("R7 external filter focus defers for this Document and cannot reopen on blur, scroll or route remount", () => {
  const page = {};
  const nextDocument = {};
  assert.equal(isAutomaticConsentPromptDeferred(page), false);
  deferAutomaticConsentPrompt(page);
  for (const formCovered of [true, false]) {
    assert.equal(shouldShowConsentDock({ ...auto, formCovered, autoDeferred: isAutomaticConsentPromptDeferred(page) }), false);
  }
  assert.equal(isAutomaticConsentPromptDeferred(page), true);
  assert.equal(isAutomaticConsentPromptDeferred(nextDocument), false);
  assert.equal(shouldShowConsentDock({ ...auto, autoDeferred: isAutomaticConsentPromptDeferred(nextDocument) }), true);
});

test("real pointer, keyboard or wheel start while automatic dock absent latches pending and not-yet-read consent", () => {
  for (const choice of ["pending", null]) {
    assert.equal(shouldDeferOnConsentInteraction(choice, false, true), true);
    assert.equal(shouldDeferOnConsentInteraction(choice, true, true), false);
    assert.equal(shouldDeferOnConsentInteraction(choice, false, false), false);
  }
  for (const choice of ["yes", "no", "unavailable"]) {
    assert.equal(shouldDeferOnConsentInteraction(choice, false, true), false);
  }
});

test("transient form coverage latches only pending/unread consent and does not remount on wheel away", () => {
  const page = {};
  for (const choice of ["pending", null]) {
    assert.equal(shouldDeferForCoveredForm(choice, true), true);
    assert.equal(shouldDeferForCoveredForm(choice, false), false);
  }
  for (const choice of ["yes", "no", "unavailable"]) {
    assert.equal(shouldDeferForCoveredForm(choice, true), false);
  }
  if (shouldDeferForCoveredForm("pending", true)) deferAutomaticConsentPrompt(page);
  assert.equal(shouldShowConsentDock({ ...auto, formCovered: false, autoDeferred: isAutomaticConsentPromptDeferred(page) }), false);
  assert.equal(shouldShowConsentDock({ ...auto, formCovered: true, autoDeferred: true, manualOpen: true }), true);
});

test("explicit settings remain available after deferral for pending and previously saved genuine choices", () => {
  for (const choice of ["pending", "yes", "no"]) {
    assert.equal(shouldShowConsentDock({ ...auto, choice, autoDeferred: true, formCovered: true, dismissed: true, manualOpen: true }), true);
  }
  assert.equal(shouldShowConsentDock({ ...auto, enabled: false, choice: "unavailable", manualOpen: true }), false);
  for (const choice of ["yes", "no", null, "unavailable"]) {
    assert.equal(shouldShowConsentDock({ ...auto, choice }), false);
  }
});

const source = readFileSync(new URL("../components/analytics/yandex-metrika.tsx", import.meta.url), "utf8");
const policy = readFileSync(new URL("../components/analytics/consent-prompt-policy.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../components/analytics/consent-banner.module.css", import.meta.url), "utf8");

test("source uses capture-phase engagement latch without blur/timer or synthetic event admission", () => {
  assert.match(source, /document\.addEventListener\("pointerdown", beforeInteraction, true\)/);
  assert.match(source, /document\.addEventListener\("keydown", beforeInteraction, true\)/);
  assert.match(source, /document\.addEventListener\("focusin", check, true\)/);
  assert.match(source, /event\.isTrusted/);
  assert.match(source, /if \(synchronous\) flushSync\(\(\) => setAutoDeferred\(true\)\)/);
  assert.doesNotMatch(source, /addEventListener\("focusout"|setAutoDeferred\(false\)/);
  assert.match(source, /isAutomaticConsentPromptDeferred\(document\)/);
  assert.match(source, /committedDeferredRef\.current = autoDeferred; \}, \[autoDeferred\]\)/);
  assert.match(source, /deferredRef\.current = true;[\s\S]*?if \(synchronous\) flushSync/);
  assert.match(source, /if \(shouldDeferForCoveredForm\(choice, formCovered\)\) defer\(\)/);
  assert.match(source, /document\.addEventListener\("wheel", beforeInteraction, \{ capture: true, passive: true \}\)/);
  assert.match(source, /document\.removeEventListener\("wheel", beforeInteraction, true\)/);
});

test("deferral never writes analytics consent; only explicit save and existing consent gate can initialize", () => {
  assert.doesNotMatch(policy, /localStorage|sessionStorage|setTimeout|fetch\(/);
  assert.equal((source.match(/localStorage\.setItem\(CONSENT_KEY,/g) ?? []).length, 1);
  assert.match(source, /function save\(next: "yes" \| "no"\)/);
  assert.match(source, /if \(choice !== "yes" \|\| !hasAnalyticsConsent\(\) \|\| !METRIKA_ID\) return;/);
  assert.match(source, /initialized\.current && next !== "yes"/);
  assert.match(source, /window\.addEventListener\("storage", changed\)/);
  assert.match(source, /catch \{ return "unavailable"; \}/);
  assert.match(source, /onClick=\{\(\) => \{ setManualOpen\(true\); setDismissed\(false\); \}/);
});

test("source caps dock height, keeps internal scroll and permits stacked choices at narrow or large text", () => {
  assert.match(css, /max-height: min\(45dvh, calc\(100dvh - 32px\)\)/);
  assert.match(css, /overflow: auto/);
  assert.match(css, /grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 7\.5rem\), 1fr\)\)/);
  assert.match(css, /@media \(max-width: 360px\)[\s\S]*?\.actions \{ grid-template-columns: minmax\(0,1fr\); \}/);
  assert.match(css, /min-height: 44px/);
  assert.doesNotMatch(css, /animation:\s*arrive|@keyframes\s+arrive|opacity:\s*0;/);
  assert.match(source, /href="\/privacy"/);
});
