// Flyer / courier bag suggestion.
// Recommend a flyer bag instead of a corrugated box when all items are small
// enough to fit in a soft polymailer.

import type { ItemType } from "./packing";

export interface FlyerBagSuggestion {
  totalItems: number;
  reason: string;
}

const THRESHOLD = { max: 30, mid: 15, min: 15 };

/**
 * Returns a flyer-bag suggestion when **every** item's dimensions are
 * all ≤ 30 × 15 × 15 cm (after sorting ascending).
 * Returns null if any item exceeds the threshold — it then needs a box.
 */
export function suggestFlyerBag(items: ItemType[]): FlyerBagSuggestion | null {
  const valid = items.filter(
    (it) =>
      it.dim &&
      it.dim.l > 0 &&
      it.dim.w > 0 &&
      it.dim.h > 0 &&
      (it.quantity || 0) > 0,
  );
  if (valid.length === 0) return null;

  let totalItems = 0;

  for (const it of valid) {
    const dims = [it.dim.l, it.dim.w, it.dim.h].sort((a, b) => a - b);
    if (dims[2] > THRESHOLD.max) return null; // biggest side too long
    if (dims[1] > THRESHOLD.mid) return null; // middle side too wide
    if (dims[0] > THRESHOLD.min) return null; // smallest side too thick
    totalItems += it.quantity;
  }

  return {
    totalItems,
    reason: `All items are ≤ ${THRESHOLD.max}×${THRESHOLD.mid}×${THRESHOLD.min} cm — use a flyer bag instead of a box.`,
  };
}

