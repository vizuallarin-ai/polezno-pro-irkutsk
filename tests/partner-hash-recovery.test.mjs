import { test } from "node:test";
import assert from "node:assert/strict";
import { recoverInitialPartnerHash } from "../components/passport/partner-hash-recovery.ts";

function fixture(hash = "#stamp-3", state = "complete", navType = "navigate", storage, entryKey = "entry-1") {
  let seq = 0;
  let rect = { top: 4000, height: 300 };
  let headingRect = { top: 4050, height: 54, bottom: 4104 };
  let match = true;
  let present = true;
  const frames = new Map();
  const timers = new Map();
  const events = new Map();
  const calls = [];
  const target = {
    matches: (selector) => match && selector === (hash === "#partners"
      ? '[data-sh-template="passport"] section#partners[data-partner-catalog-section]'
      : '[data-sh-template="passport"] article[data-partner-catalog-card]'),
    querySelector: (selector) => selector === "h2" && hash === "#partners" ? { getBoundingClientRect: () => headingRect } : null,
    getBoundingClientRect: () => rect,
    scrollIntoView: (options) => calls.push(options),
  };
  const doc = { readyState: state, documentElement: { scrollHeight: 6794 }, getElementById: (id) => present && id === (hash === "#partners" ? "partners" : "stamp-3") ? target : null };
  const window = {
    location: { hash },
    sessionStorage: storage,
    navigation: { currentEntry: { key: entryKey } },
    document: doc,
    scrollY: 0,
    innerHeight: 900,
    performance: { getEntriesByType: () => [{ type: navType }] },
    getComputedStyle: () => ({scrollMarginTop: rect.height > 0 ? "160px" : "0px"}),
    setTimeout: (fn, delay) => { timers.set(++seq, {fn,delay}); return seq; },
    clearTimeout: id => timers.delete(id),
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
    window, doc, events, calls, frames, frame, timers,
    fireTimer: delay => { const entry = [...timers].find(([,t]) => t.delay === delay); if (entry) { timers.delete(entry[0]); entry[1].fn(); } },
    start: () => recoverInitialPartnerHash(window),
    settle: () => { frame(); frame(); },
    setRect: (top, height = 300) => { rect = { top, height, bottom:top+height }; if(hash==="#partners")headingRect={top:top+50,height:height>0?54:0,bottom:top+104}; },
    setHeading: (top,height=54) => { headingRect={top,height,bottom:top+height}; },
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

test("no action for unrelated, malformed, missing or changed hashes", () => {
  for (const hash of ["", "#about", "#stamp-", "#stamp-0", "#stamp-03", "#stamp-3x", "#stamp-999"]) {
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

test("repair an observed native history clamp only after the actual layout expands", () => {
  for (const navType of ["reload", "back_forward"]) {
    const f = fixture("#stamp-3", "complete", navType);
    f.doc.documentElement.scrollHeight = 1236;
    f.window.scrollY = 336;
    f.setRect(0, 0);
    f.start();
    f.settle();
    assert.equal(f.calls.length, 0);
    f.doc.documentElement.scrollHeight = 6794;
    f.setRect(4039, 300);
    f.fireTimer(60); f.settle();
    assert.deepEqual(f.calls, [{ block: "start", behavior: "instant" }]);
    assert.equal(f.events.size, 0);
    assert.equal(f.timers.size, 0);
    f.settle();
    assert.equal(f.calls.length, 1);
  }
});

test("do not infer clamping from an ordinary history restore, even near the top", () => {
  for (const navType of ["reload", "back_forward"])
    for (const y of [0, 200, 336, 3000]) {
      const f=fixture("#stamp-3","complete",navType);
      f.window.scrollY=y; f.start(); f.settle();
      assert.equal(f.calls.length,0);
      assert.equal(f.events.size,0);
    }
});

test("a collapsed layout is not sufficient if native or user scroll has moved away from its clamp", () => {
  for (const y of [0,200,1000]) {
    const f=fixture("#stamp-3","complete","back_forward");
    f.doc.documentElement.scrollHeight=1236; f.setRect(0,0);
    f.start();f.settle();f.window.scrollY=y;
    f.doc.documentElement.scrollHeight=6794; f.setRect(4000,300);
    f.fireTimer(60);f.settle();
    assert.equal(f.calls.length,0);
  }
});

test("late layout recovery is bounded and cancels immediately on user interaction", () => {
  for (const cancellation of ["deadline","wheel","pointerdown","touchstart","keydown","hashchange","cleanup"]) {
    const f=fixture("#stamp-3","complete","reload");
    f.doc.documentElement.scrollHeight=1236;f.window.scrollY=336;f.setRect(0,0);
    const stop=f.start();f.settle();
    if (cancellation==="deadline") f.fireTimer(2500);
    else if(cancellation==="cleanup") stop?.();
    else f.emit(cancellation);
    f.doc.documentElement.scrollHeight=6794;f.setRect(4000,300);
    f.fireTimer(60);f.settle();
    assert.equal(f.calls.length,0,cancellation);
    assert.equal(f.events.size,0,cancellation);
    assert.equal(f.timers.size,0,cancellation);
    assert.equal(f.frames.size,0,cancellation);
  }
});
function memoryStorage() {
  const values = new Map();
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test("a known anchored history entry recovers even when its collapsed layout preceded hydration", () => {
  const storage=memoryStorage();
  const first=fixture("#stamp-3","complete","navigate",storage);
  first.window.scrollY=4215; first.setRect(160,300);
  first.start();first.settle();first.emit("pagehide");
  const entries=JSON.parse([...storage.values.values()][0]);
  assert.deepEqual(entries,[{key:"#stamp-3:entry-1",away:false}]);
  for (const navType of ["reload","back_forward"]) {
    const f=fixture("#stamp-3","complete",navType,storage);
    f.window.scrollY=336;f.setRect(4039,300);
    f.start();f.settle();
    assert.equal(f.calls.length,1);
    f.settle();assert.equal(f.calls.length,1);
  }
  const different=fixture("#stamp-3","complete","back_forward",storage,"entry-2");
  different.window.scrollY=336;different.start();different.settle();
  assert.equal(different.calls.length,0);
});

test("deliberate away history position is never overridden even at the exact clamp limit", () => {
  const storage=memoryStorage();
  const first=fixture("#stamp-3","complete","navigate",storage);
  first.window.scrollY=4215;first.setRect(160,300);
  first.start();first.settle();
  first.emit("wheel");
  first.window.scrollY=336;first.setRect(4039,300);
  first.emit("pagehide");
  assert.deepEqual(JSON.parse([...storage.values.values()][0]),[{key:"#stamp-3:entry-1",away:true}]);
  for (const navType of ["reload","back_forward"]) {
    const f=fixture("#stamp-3","complete",navType,storage);
    f.doc.documentElement.scrollHeight=1236;f.window.scrollY=336;f.setRect(0,0);
    f.start();f.settle();
    f.doc.documentElement.scrollHeight=6794;f.setRect(4039,300);
    f.fireTimer(60);f.settle();
    assert.equal(f.calls.length,0);
    f.emit("pagehide");
    assert.equal(JSON.parse([...storage.values.values()][0])[0].away,true);
  }
  // Following the link again is a new navigation, not a restored history entry.
  const again=fixture("#stamp-3","complete","navigate",storage);
  again.start();again.settle();
  assert.equal(again.calls.length,1);
});

test("valid history storage remains bounded; unknown hashes never write any value", () => {
  const storage=memoryStorage();
  for(let i=0;i<20;i++) {
    const f=fixture("#stamp-3","complete","navigate",storage,"entry-"+i);
    f.start();f.settle();f.emit("pagehide");
  }
  const old=JSON.stringify([...storage.values]);
  const records=JSON.parse([...storage.values.values()][0]);
  assert.equal(records.length,16);
  assert.equal(records[0].key,"#stamp-3:entry-4");
  for (const hash of ["","#about","#stamp-999","#stamp-03"]) {
    const f=fixture(hash,"complete","navigate",storage);
    f.start();f.settle();f.emit("pagehide");
  }
  assert.equal(JSON.stringify([...storage.values]),old);
});

test("native #partners section restores exact initial and clamped history jumps, no generic anchors",()=>{
  const direct=fixture("#partners");direct.start();direct.settle();
  assert.equal(direct.calls.length,1);assert.equal(direct.window.location.hash,"#partners");
  const marked=fixture("#partners");marked.setMatch(false);marked.start();marked.settle();assert.equal(marked.calls.length,0);
  const storage=memoryStorage(),click=fixture("#partners","complete","navigate",storage);
  click.window.scrollY=3391;click.setRect(120,1800);click.setHeading(170);click.start();click.settle();click.emit("pagehide");
  assert.deepEqual(JSON.parse([...storage.values.values()][0]),[{key:"#partners:entry-1",away:false}]);
  for(const nav of ["reload","back_forward"]) {
    const f=fixture("#partners","complete",nav,storage);f.window.scrollY=336;f.setRect(3175,1800);f.setHeading(3225);f.start();f.settle();
    assert.equal(f.calls.length,1);f.settle();assert.equal(f.calls.length,1);
  }
});
test("catalog section heading, not tall section extent, distinguishes deliberate away from anchored entry",()=>{
  const storage=memoryStorage(),first=fixture("#partners","complete","navigate",storage);
  first.window.scrollY=3391;first.setRect(120,3000);first.setHeading(170);first.start();first.settle();
  first.emit("wheel");first.window.scrollY=4300;first.setRect(-790,3000);first.setHeading(-740);first.emit("pagehide");
  assert.deepEqual(JSON.parse([...storage.values.values()][0]),[{key:"#partners:entry-1",away:true}]);
  for(const nav of ["reload","back_forward"]) {
    const f=fixture("#partners","complete",nav,storage);f.window.scrollY=336;f.setRect(3175,3000);f.setHeading(3225);f.start();f.settle();
    assert.equal(f.calls.length,0);f.emit("pagehide");assert.equal(JSON.parse([...storage.values.values()][0])[0].away,true);
  }
});
test("catalog initial recovery remains bounded and cancels if user interacts or heading is not ready",()=>{
  const f=fixture("#partners","complete","reload");f.doc.documentElement.scrollHeight=1236;f.window.scrollY=336;f.setRect(0,0);f.start();f.settle();
  assert.equal(f.calls.length,0);f.emit("wheel");f.setRect(3175,3000);f.setHeading(3225);f.fireTimer(60);f.settle();assert.equal(f.calls.length,0);
  const ready=fixture("#partners","complete","reload");ready.doc.documentElement.scrollHeight=1236;ready.window.scrollY=336;ready.setRect(0,0);ready.start();ready.settle();
  ready.doc.documentElement.scrollHeight=6794;ready.setRect(3175,3000);ready.setHeading(3225);ready.fireTimer(60);ready.settle();assert.equal(ready.calls.length,1);
});
