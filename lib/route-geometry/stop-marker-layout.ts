export type StopMarkerPoint = { x: number; y: number };
export type StopMarkerAnchor = StopMarkerPoint & { id: string };
export type StopMarkerAvoidRect = { left: number; top: number; width: number; height: number };
export type StopMarkerPlacement = {
  id: string; anchor: StopMarkerPoint; label: StopMarkerPoint | null;
  coincident: boolean; nearby: boolean;
};

export const STOP_MARKER_HIT_SIZE = 44;
export const STOP_MARKER_BADGE_SIZE = 28;
const HIT_GAP = 4;
const HIT_SPACING = STOP_MARKER_HIT_SIZE + HIT_GAP;
const EDGE = HIT_SPACING / 2;
const MAX_OFFSET = 96;
// A moved label must leave its real anchor and a short leader visibly outside its badge.
const MIN_VISIBLE_OFFSET = 22;
const ANCHOR_CLEARANCE = 20;
const LEADER_CLEARANCE = 6;
const LABEL_CLEARANCE = STOP_MARKER_BADGE_SIZE / 2 + 2;
const EPS = 0.0001;

const distance = (a: StopMarkerPoint, b: StopMarkerPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const offsets: StopMarkerPoint[] = [];
for (let x = -MAX_OFFSET; x <= MAX_OFFSET; x += 6) {
  for (let y = -MAX_OFFSET; y <= MAX_OFFSET; y += 6) {
    if (Math.hypot(x, y) <= MAX_OFFSET) offsets.push({ x, y });
  }
}
offsets.sort((a, b) => a.x ** 2 + a.y ** 2 - b.x ** 2 - b.y ** 2 || a.y - b.y || a.x - b.x);

function distanceToSegment(p: StopMarkerPoint, a: StopMarkerPoint, b: StopMarkerPoint) {
  const dx = b.x - a.x, dy = b.y - a.y, squared = dx * dx + dy * dy;
  if (!squared) return distance(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / squared));
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}
function orient(a: StopMarkerPoint, b: StopMarkerPoint, c: StopMarkerPoint) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function ambiguousLeaders(a: StopMarkerPoint, b: StopMarkerPoint, c: StopMarkerPoint, d: StopMarkerPoint) {
  if (distance(a, b) <= EPS || distance(c, d) <= EPS) return false;
  const abC = orient(a, b, c), abD = orient(a, b, d), cdA = orient(c, d, a), cdB = orient(c, d, b);
  if (abC * abD < 0 && cdA * cdB < 0) return true;
  if ([abC, abD, cdA, cdB].every(n => Math.abs(n) <= EPS)) {
    const axis = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? "x" : "y";
    // A shared geographic start is legitimate; overlapping rays are not.
    return Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis])) -
      Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis])) > EPS;
  }
  return false;
}
function hitsRect(p: StopMarkerPoint, r: StopMarkerAvoidRect) {
  return p.x + EDGE > r.left && p.x - EDGE < r.left + r.width &&
    p.y + EDGE > r.top && p.y - EDGE < r.top + r.height;
}

/**
 * Screen-space labels for the admin stop picker only. The projected anchors
 * never move: only numbered labels may move, connected by unambiguous leaders.
 * Every rendered label keeps a separate 44px hit target. If a crowded
 * viewport cannot accommodate one nearby, return its true anchor with no
 * label so the editor can point users to the existing stop list / zoom.
 * Maintain original array order even when prioritizing a selected stop.
 */
export function layoutStopMarkers(
  input: readonly StopMarkerAnchor[], width: number, height: number,
  options: { selected?: string | null; avoid?: readonly StopMarkerAvoidRect[] } = {},
): StopMarkerPlacement[] {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return [];
  const visible = input.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height);
  const bucketKey = (x: number, y: number) => `${x}:${y}`;
  const buckets = new Map<string, StopMarkerAnchor[]>();
  for (const p of visible) {
    const key = bucketKey(Math.floor(p.x / ANCHOR_CLEARANCE), Math.floor(p.y / ANCHOR_CLEARANCE));
    const bucket = buckets.get(key);
    if (bucket) bucket.push(p); else buckets.set(key, [p]);
  }
  const anyNear = (left: number, top: number, right: number, bottom: number, predicate: (q: StopMarkerAnchor) => boolean) => {
    for (let x = Math.floor(left / ANCHOR_CLEARANCE); x <= Math.floor(right / ANCHOR_CLEARANCE); x++) {
      for (let y = Math.floor(top / ANCHOR_CLEARANCE); y <= Math.floor(bottom / ANCHOR_CLEARANCE); y++) {
        if (buckets.get(bucketKey(x, y))?.some(predicate)) return true;
      }
    }
    return false;
  };
  const obscuresAnchor = (p: StopMarkerPoint, own: StopMarkerAnchor) => anyNear(
    p.x - ANCHOR_CLEARANCE, p.y - ANCHOR_CLEARANCE, p.x + ANCHOR_CLEARANCE, p.y + ANCHOR_CLEARANCE,
    q => q !== own && distance(p, q) < ANCHOR_CLEARANCE,
  );
  const leaderApproachesAnchor = (own: StopMarkerAnchor, label: StopMarkerPoint) => distance(own, label) > EPS && anyNear(
    Math.min(own.x, label.x) - LEADER_CLEARANCE, Math.min(own.y, label.y) - LEADER_CLEARANCE,
    Math.max(own.x, label.x) + LEADER_CLEARANCE, Math.max(own.y, label.y) + LEADER_CLEARANCE,
    q => {
      if (q === own) return false;
      const separation = distance(own, q);
      // Distinguishable dots have a 6px clearance. Closer dots cannot have
      // more clearance than their real separation, so do not approach them.
      return separation > EPS && distanceToSegment(q, own, label) < Math.min(LEADER_CLEARANCE, separation) - EPS;
    },
  );
  const capacity = Math.floor(width / HIT_SPACING) * Math.floor(height / HIT_SPACING);
  function place(ranked: readonly StopMarkerAnchor[]) {
    const placed: { anchor: StopMarkerAnchor; label: StopMarkerPoint }[] = [];
    const labels = new Map<StopMarkerAnchor, StopMarkerPoint>();
    for (const anchor of ranked) {
      if (placed.length >= capacity) break;
      let best: StopMarkerPoint | null = null, bestScore = Infinity;
      for (const offset of offsets) {
        const label = { x: Math.max(EDGE, Math.min(width - EDGE, anchor.x + offset.x)),
          y: Math.max(EDGE, Math.min(height - EDGE, anchor.y + offset.y)) };
        const d = distance(anchor, label);
        if (d > MAX_OFFSET || (d > EPS && d < MIN_VISIBLE_OFFSET) ||
            options.avoid?.some(r => hitsRect(label, r)) ||
            placed.some(q => Math.abs(q.label.x - label.x) < HIT_SPACING && Math.abs(q.label.y - label.y) < HIT_SPACING) ||
            obscuresAnchor(label, anchor) || leaderApproachesAnchor(anchor, label) ||
            placed.some(q => distanceToSegment(q.label, anchor, label) < LABEL_CLEARANCE ||
              distanceToSegment(label, q.anchor, q.label) < LABEL_CLEARANCE ||
              ambiguousLeaders(anchor, label, q.anchor, q.label))) continue;
        if (d < bestScore) { best = label; bestScore = d; }
        if (d === 0) break;
      }
      if (best) { placed.push({ anchor, label: best }); labels.set(anchor, best); }
    }
    return labels;
  }
  // Selection must not scatter a valid layout. Only prioritize it if the
  // otherwise stable layout would hide its label in a crowded viewport.
  let labels = place(visible);
  const selected = visible.find(p => p.id === options.selected);
  if (selected && !labels.has(selected)) {
    const preferred = place([selected, ...visible.filter(p => p !== selected)]);
    if (preferred.has(selected)) labels = preferred;
  }
  return visible.map(p => {
    const near = (predicate: (q: StopMarkerAnchor) => boolean) => anyNear(
      p.x - LEADER_CLEARANCE, p.y - LEADER_CLEARANCE, p.x + LEADER_CLEARANCE, p.y + LEADER_CLEARANCE,
      q => q !== p && predicate(q),
    );
    return { id: p.id, anchor: { x: p.x, y: p.y }, label: labels.get(p) ?? null,
      coincident: near(q => distance(p, q) <= EPS),
      nearby: near(q => { const d = distance(p, q); return d > EPS && d < LEADER_CLEARANCE; }) };
  });
}
