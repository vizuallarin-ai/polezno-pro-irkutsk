/** Hysteresis follows the last local extremum, not every tiny trackpad delta. */
export type HeaderScrollState = { anchor: number; hidden: boolean };

export function nextHeaderScroll(
  state: HeaderScrollState, offset: number, headerHeight: number, pinned: boolean,
): HeaderScrollState {
  const y = Math.max(0, offset);
  if (pinned || y <= headerHeight + 20) return { anchor: y, hidden: false };
  if (state.hidden) {
    const peak = Math.max(y, state.anchor);
    return peak - y >= 16 ? { anchor: y, hidden: false } : { anchor: peak, hidden: true };
  }
  const trough = Math.min(y, state.anchor);
  return y - trough >= 44 ? { anchor: y, hidden: true } : { anchor: trough, hidden: false };
}
