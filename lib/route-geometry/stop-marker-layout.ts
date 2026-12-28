export type StopMarkerPoint = { x: number; y: number };
export type StopMarkerAnchor = StopMarkerPoint & { id: string };
export type StopMarkerAvoidRect = { left: number; top: number; width: number; height: number };
export type StopMarkerPlacement = { id: string; anchor: StopMarkerPoint; label: StopMarkerPoint | null };

export const STOP_MARKER_HIT_SIZE = 44;
export const STOP_MARKER_BADGE_SIZE = 28;
const HIT_GAP = 4;
const HIT_SPACING = STOP_MARKER_HIT_SIZE + HIT_GAP;
const EDGE = HIT_SPACING / 2;
const MAX_OFFSET = 96;
// A moved label must leave its real anchor and a short leader visibly outside its badge.
const MIN_VISIBLE_OFFSET = 22;
const ANCHOR_CLEARANCE = 20;
const LABEL_CLEARANCE = STOP_MARKER_BADGE_SIZE / 2 + 2;
const EPS = 0.0001;

const distance = (a: StopMarkerPoint, b: StopMarkerPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const offsets: StopMarkerPoint[] = [];
for (let x = -MAX_OFFSET; x <= MAX_OFFSET; x += 12) {
  for (let y = -MAX_OFFSET; y <= MAX_OFFSET; y += 12) {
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
function crosses(a: StopMarkerPoint, b: StopMarkerPoint, c: StopMarkerPoint, d: StopMarkerPoint) {
  return orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;
}
function hitsRect(p: StopMarkerPoint, r: StopMarkerAvoidRect) {
  return p.x + EDGE > r.left && p.x - EDGE < r.left + r.width &&
    p.y + EDGE > r.top && p.y - EDGE < r.top + r.height;
}

/**
 * Screen-space labels for the admin stop picker only. The projected anchors
 * never move: only numbered labels may move, connected by leaders. Every
 * rendered label keeps a separate 44px hit target. If a crowded viewport
 * cannot accommodate one nearby, return its true anchor with no label so the
 * editor can point users to the existing stop list / zoom rather than stack
 * inaccessible targets. The selected stop gets first choice, while output
 * remains in original array order for predictable keyboard navigation.
 */
export function layoutStopMarkers(
  input: readonly StopMarkerAnchor[], width: number, height: number,
  options: { selected?: string | null; avoid?: readonly StopMarkerAvoidRect[] } = {},
): StopMarkerPlacement[] {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return [];
  const visible = input.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height);
  if (width < HIT_SPACING || height < HIT_SPACING) {
    return visible.map(p => ({ id: p.id, anchor: { x: p.x, y: p.y }, label: null }));
  }
  const bucketKey = (x: number, y: number) => `${x}:${y}`;
  const buckets = new Map<string, StopMarkerAnchor[]>();
  for (const p of visible) {
    const key = bucketKey(Math.floor(p.x / ANCHOR_CLEARANCE), Math.floor(p.y / ANCHOR_CLEARANCE));
    const bucket = buckets.get(key);
    if (bucket) bucket.push(p); else buckets.set(key, [p]);
  }
  const obscuresAnchor = (p: StopMarkerPoint, own: StopMarkerAnchor) => {
    const bx = Math.floor(p.x / ANCHOR_CLEARANCE), by = Math.floor(p.y / ANCHOR_CLEARANCE);
    for (let x = bx - 1; x <= bx + 1; x++) {
      for (let y = by - 1; y <= by + 1; y++) {
        if (buckets.get(bucketKey(x, y))?.some(q => q !== own && distance(p, q) < ANCHOR_CLEARANCE)) return true;
      }
    }
    return false;
  };
  const ranked = [...visible].sort((a, b) => Number(b.id === options.selected) - Number(a.id === options.selected));
  const placed: { anchor: StopMarkerAnchor; label: StopMarkerPoint }[] = [];
  const labels = new Map<StopMarkerAnchor, StopMarkerPoint>();
  const capacity = Math.floor(width / HIT_SPACING) * Math.floor(height / HIT_SPACING);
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
          obscuresAnchor(label, anchor) ||
          placed.some(q => distanceToSegment(q.label, anchor, label) < LABEL_CLEARANCE ||
            distanceToSegment(label, q.anchor, q.label) < LABEL_CLEARANCE)) continue;
      // Prefer short leaders; give a clear non-crossing alternative priority.
      const score = d + placed.filter(q => crosses(anchor, label, q.anchor, q.label)).length * 24;
      if (score < bestScore) { best = label; bestScore = score; }
      if (score === 0) break;
    }
    if (best) { placed.push({ anchor, label: best }); labels.set(anchor, best); }
  }
  return visible.map(p => ({ id: p.id, anchor: { x: p.x, y: p.y }, label: labels.get(p) ?? null }));
}
