import { test } from "node:test";
import assert from "node:assert/strict";
import { recoverInitialPartnerHash } from "../components/passport/partner-hash-recovery.ts";

function fixture(hash = "#stamp-3", state = "complete") {
  let seq = 0;
  let rect = { top: 4000, height: 300 };
  let match = true;
  let present = true;
  const frames = new Map();
  const events = new Map();
  const calls = [];
  const target = {
    matches: (selector) => match && selector === '[data-sh-template="passport"] article[data-partner-catalog-card]',
    getBoundingClientRect: () => rect,
    scrollIntoView: (options) => calls.push(options),
  };
  const doc = { readyState: state, getElementById: (id) => present && id === "stamp-3" ? target : null };
  const window = {
    location: { hash },
    document: doc,
    scrollY: 0,
    innerHeight: 900,
    requestAnimationFrame: (fn) => { frames.set(++seq, fn); return seq; },
    cancelAnimationFrame: (id) => frames.delete(id),
    addEventListener: (type, fn) => events.set(type, fn),
    removeEventListener: (type) => events.delete(type),
  };
  const frame = () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach(fn => fn(0));
  };
  return {
    window, doc, events, calls, frames, frame,
    start: () => recoverInitialPartnerHash(window),
    settle: () => { frame(); frame(); },
    setRect: (top, height = 300) => { rect = { top, height }; },
    setMatch: (value) => { match = value; },
    setPresent: (value) => { present = value; },
    emit: (type) => events.get(type)?.(),
  };
}

test("recover a missed native stamp jump once after document load and two frames", () => {
  const f = fixture("#stamp-3", "loading");
  f.start();
  f.settle();
  assert.equal(f.calls.length, 0);
  f.emit("load");
  f.frame();
  assert.equal(f.calls.length, 0);
  f.frame();
  assert.deepEqual(f.calls, [{ block: "start", behavior: "instant" }]);
  assert.equal(f.events.size, 0);
  f.settle();
  assert.equal(f.calls.length, 1);
});

test("on an already-loaded document recover after two frames, without touching location", () => {
  const f = fixture();
  f.start();
  f.settle();
  assert.equal(f.calls.length, 1);
  assert.equal(f.window.location.hash, "#stamp-3");
});

test("preserve native anchor, nonzero scroll, visible target or unavailable target", () => {
  for (const change of [
    (f) => { f.window.scrollY = 500; },
    (f) => f.setRect(140),
    (f) => f.setRect(4000, 0),
    (f) => f.setPresent(false),
    (f) => f.setMatch(false),
  ]) {
    const f = fixture();
    f.start();
    change(f);
    f.settle();
    assert.equal(f.calls.length, 0);
    assert.equal(f.events.size, 0);
  }
});

test("no action for non-stamp, malformed, missing or changed hashes", () => {
  for (const hash of ["", "#partners", "#stamp-", "#stamp-0", "#stamp-03", "#stamp-3x", "#stamp-999"]) {
    const f = fixture(hash);
    f.start();
    f.settle();
    assert.equal(f.calls.length, 0);
    assert.equal(f.events.size, 0);
  }
  const f = fixture();
  f.start();
  f.window.location.hash = "#about";
  f.settle();
  assert.equal(f.calls.length, 0);
});

test("any interaction, hash change, pagehide and effect cleanup cancel pending recovery", () => {
  for (const kind of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange", "pagehide", "unmount"]) {
    for (const state of ["complete", "loading"]) {
      const f = fixture("#stamp-3", state);
      const stop = f.start();
      f.frame();
      if (kind === "unmount") stop?.();
      else f.emit(kind);
      f.emit("load");
      f.settle();
      assert.equal(f.calls.length, 0, kind);
      assert.equal(f.events.size, 0, kind);
      assert.equal(f.frames.size, 0, kind);
    }
  }
});
