import test from "node:test";
import assert from "node:assert/strict";
import { nextHeaderScroll } from "../lib/header-scroll";

test("the top is always shown and a gentle nudge does not hide navigation", () => {
  assert.deepEqual(nextHeaderScroll({anchor: 250, hidden: true}, -10, 80, false), {anchor: 0, hidden: false});
  assert.deepEqual(nextHeaderScroll({anchor: 90, hidden: false}, 126, 80, false), {anchor: 90, hidden: false});
});
test("scroll past the threshold to hide; reveal earlier going back up", () => {
  let s = nextHeaderScroll({anchor: 105, hidden: false}, 170, 80, false);
  assert.equal(s.hidden, true);
  s = nextHeaderScroll(s, 210, 80, false);
  assert.equal(nextHeaderScroll(s, 203, 80, false).hidden, true);
  assert.deepEqual(nextHeaderScroll(s, 190, 80, false), {anchor: 190, hidden: false});
});
test("focus, a disclosure or a mobile dialog pins, even mid-scroll", () => {
  assert.deepEqual(nextHeaderScroll({anchor: 300, hidden: true}, 380, 80, true), {anchor: 380, hidden: false});
});
