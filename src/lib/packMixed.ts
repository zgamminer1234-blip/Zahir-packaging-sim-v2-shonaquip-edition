// Mixed-size box packing: greedily choose the smallest stock box that achieves
// the best utilization for the remaining items at each step. This lets a small
// item ship in a small box while a large item ships in a large box, instead of
// forcing everything into one box size.

import { pack, type Dim3, type ItemType, type PackResult } from "./packing";

export interface StockBox {
  name: string;
  dim: Dim3;
}

export function packMixed(
  items: ItemType[],
  stockBoxes: StockBox[],
  maxBoxWeight = 0,
): PackResult {
  const total = items.reduce((s, it) => s + (it.quantity || 0), 0);
  const repItemVolume =
    items.length > 0
      ? Math.max(...items.map((it) => it.dim.l * it.dim.w * it.dim.h))
      : 0;

  const empty: PackResult = {
    placements: [],
    boxes: [],
    itemsPerBox: 0,
    boxesNeeded: 0,
    utilization: 0,
    totalQuantity: total,
    unusedSpaces: [],
    itemVolume: repItemVolume,
    boxVolume: 0,
    weightLimited: false,
    perType: items.map((it, idx) => ({
      name: it.name?.trim() || `Item ${idx + 1}`,
      placed: 0,
      requested: it.quantity || 0,
    })),
  };

  if (!stockBoxes.length || total <= 0) return empty;

  // First, try to fit everything in a single box using the largest stock box
  // available. If it all fits in one, prefer that — mixed sizes only kick in
  // when items overflow.
  const largest = [...stockBoxes].sort(
    (a, b) => b.dim.l * b.dim.w * b.dim.h - a.dim.l * a.dim.w * a.dim.h,
  )[0];
  if (largest) {
    const singleTry = pack({ items, box: largest.dim, maxBoxWeight });
    if (singleTry.boxesNeeded === 1 && singleTry.itemsPerBox === total) {
      return {
        ...singleTry,
        boxes: singleTry.boxes.map((b) => ({
          ...b,
          boxDim: largest.dim,
          boxName: largest.name,
        })),
      };
    }
  }

  // Mutable remaining quantities by type index
  const remaining = items.map((it) => ({ ...it, quantity: it.quantity || 0 }));
  const placedByType = new Array(items.length).fill(0) as number[];
  const boxesOut: PackResult["boxes"] = [];
  const HARD_CAP = 5000;
  let globalIndex = 1;
  let firstUtil = 0;
  let firstItems = 0;
  let firstBoxVol = 0;

  while (remaining.some((r) => r.quantity > 0) && boxesOut.length < HARD_CAP) {
    // Pass the full remaining array (quantity-0 entries are ignored internally)
    // so typeIndex values returned by pack() line up with our `remaining` array.
    const stillNeed = remaining;

    // Score each stock box by how well a single box packs the remaining items.
    let best: {
      sb: StockBox;
      placements: PackResult["boxes"][0]["placements"];
      unusedSpaces: PackResult["boxes"][0]["unusedSpaces"];
      utilization: number;
      placed: number;
      boxVol: number;
    } | null = null;

    for (const sb of stockBoxes) {
      const boxVol = sb.dim.l * sb.dim.w * sb.dim.h;
      if (boxVol <= 0) continue;
      const r = pack({ items: stillNeed, box: sb.dim, maxBoxWeight });
      if (!r.boxes[0] || r.boxes[0].placements.length === 0) continue;
      const placed = r.boxes[0].placements.length;
      const util = r.boxes[0].placements.reduce(
        (s, p) => s + p.l * p.w * p.h,
        0,
      ) / boxVol;

      // Prefer: higher utilization (>2% gap), then smaller box volume,
      // then more items placed.
      const better =
        !best ||
        util > best.utilization + 0.02 ||
        (Math.abs(util - best.utilization) <= 0.02 && boxVol < best.boxVol - 1e-6) ||
        (Math.abs(util - best.utilization) <= 0.02 &&
          Math.abs(boxVol - best.boxVol) < 1e-6 &&
          placed > best.placed);

      if (better) {
        best = {
          sb,
          placements: r.boxes[0].placements,
          unusedSpaces: r.boxes[0].unusedSpaces,
          utilization: util,
          placed,
          boxVol,
        };
      }
    }

    if (!best) break;

    // Rewrite placement indices to a continuous global sequence and tally.
    const adjusted = best.placements.map((p) => {
      placedByType[p.typeIndex] = (placedByType[p.typeIndex] || 0) + 1;
      return { ...p, index: globalIndex++ };
    });

    // Deduct placed counts from remaining by typeIndex.
    const decBy = new Map<number, number>();
    for (const p of best.placements) {
      decBy.set(p.typeIndex, (decBy.get(p.typeIndex) || 0) + 1);
    }
    decBy.forEach((cnt, typeIdx) => {
      if (remaining[typeIdx]) {
        remaining[typeIdx].quantity = Math.max(
          0,
          remaining[typeIdx].quantity - cnt,
        );
      }
    });

    boxesOut.push({
      placements: adjusted,
      unusedSpaces: best.unusedSpaces,
      boxDim: best.sb.dim,
      boxName: best.sb.name,
    });

    if (boxesOut.length === 1) {
      firstUtil = best.utilization;
      firstItems = best.placed;
      firstBoxVol = best.boxVol;
    }
  }

  return {
    placements: boxesOut[0]?.placements ?? [],
    boxes: boxesOut,
    itemsPerBox: firstItems,
    boxesNeeded: boxesOut.length,
    utilization: firstUtil,
    totalQuantity: total,
    unusedSpaces: boxesOut[0]?.unusedSpaces ?? [],
    itemVolume: repItemVolume,
    boxVolume: firstBoxVol,
    weightLimited: false,
    perType: items.map((it, idx) => ({
      name: it.name?.trim() || `Item ${idx + 1}`,
      placed: placedByType[idx] || 0,
      requested: it.quantity || 0,
    })),
  };
}
