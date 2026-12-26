// Rectangles stay in document coordinates: a button clipped by a scrolling
// panel is still a navigation target. The caller scrolls the chosen button in.
const EPSILON = .01;

function rectangle(record, index) {
  if (!record || record.disabled || record.hidden) return null;
  const { left, top } = record;
  const right = record.right ?? left + record.width;
  const bottom = record.bottom ?? top + record.height;
  if (![left, top, right, bottom].every(Number.isFinite) || right - left <= 0 || bottom - top <= 0 || record.width === 0 || record.height === 0) return null;
  return { index, left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
}

function intervalGap(a0, a1, b0, b1) {
  return Math.max(0, a0 - b1, b0 - a1);
}

/**
 * Return the original record index for a directional button move.
 *
 * Buttons ahead in the same row/column take priority. Otherwise a diagonal
 * candidate is allowed in a forward cone, preferring a short, straight move.
 * At an edge, wrapping stays in the current row/column and chooses its opposite
 * end. This preserves simple list wrapping without jumping to a different row.
 * Equal scores resolve by original record order. Zero direction keeps focus;
 * an invalid current index starts at the first usable button, or -1 if empty.
 */
export function findMenuTarget(records, currentIndex, direction = {}) {
  const usable = Array.isArray(records) ? records.map(rectangle).filter(Boolean) : [];
  const current = usable.find(record => record.index === currentIndex);
  if (!current) return usable[0]?.index ?? -1;
  const x = Number.isFinite(direction?.x) ? direction.x : 0;
  const y = Number.isFinite(direction?.y) ? direction.y : 0;
  if (Math.abs(x) < EPSILON && Math.abs(y) < EPSILON) return current.index;
  const horizontal = Math.abs(x) >= Math.abs(y), sign = Math.sign(horizontal ? x : y);
  const center = horizontal ? 'x' : 'y', cross = horizontal ? 'y' : 'x';
  const start = horizontal ? 'left' : 'top', end = horizontal ? 'right' : 'bottom';
  const crossStart = horizontal ? 'top' : 'left', crossEnd = horizontal ? 'bottom' : 'right';
  const peers = usable.filter(record => record.index !== current.index).map(record => {
    const forward = sign * (record[center] - current[center]);
    const lateral = Math.abs(record[cross] - current[cross]);
    const overlap = Math.min(record[crossEnd], current[crossEnd]) - Math.max(record[crossStart], current[crossStart]);
    const gap = intervalGap(record[crossStart], record[crossEnd], current[crossStart], current[crossEnd]);
    const edgeGap = sign > 0 ? Math.max(0, record[start] - current[end]) : Math.max(0, current[start] - record[end]);
    return { record, forward, lateral, lane: overlap > EPSILON, gap, edgeGap };
  });
  const ahead = peers.filter(candidate => candidate.forward > EPSILON);
  const aligned = ahead.filter(candidate => candidate.lane);
  // A tiny forward offset must not turn a mostly perpendicular move into an
  // apparent left/right or up/down neighbor. Overlapping row/column spans are
  // exempt: wide buttons can legitimately connect a grid to its footer.
  const candidates = aligned.length ? aligned : ahead.filter(candidate => candidate.forward >= candidate.gap * .5);
  if (candidates.length) {
    candidates.sort((a, b) => {
      const score = candidate => candidate.forward + candidate.lateral * (candidate.lane ? .5 : 2);
      return score(a) - score(b) || a.edgeGap - b.edgeGap || a.lateral - b.lateral || a.record.index - b.record.index;
    });
    return candidates[0].record.index;
  }
  const lane = peers.filter(candidate => candidate.lane && candidate.forward < -EPSILON);
  if (!lane.length) return current.index;
  lane.sort((a, b) => a.forward - b.forward || a.lateral - b.lateral || a.record.index - b.record.index);
  return lane[0].record.index;
}
