import { pack, type Dim3, type ItemType } from "./packing";

export interface BoxSuggestion {
  box: Dim3;
  itemsPerBox: number;
  boxesNeeded: number;
  utilization: number;
  label: string;
  reason: string;
  inStock?: boolean;
}

// Generate candidate box sizes by scaling the user's box and trying common
// warehouse dimensions, then pack each and rank.
function candidateBoxes(items: ItemType[], current: Dim3): { dim: Dim3; label: string }[] {
  const out: { dim: Dim3; label: string }[] = [];
  const seen = new Set<string>();

  const push = (dim: Dim3, label: string) => {
    const k = `${dim.l.toFixed(2)}_${dim.w.toFixed(2)}_${dim.h.toFixed(2)}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ dim, label });
  };

  // Minimum box must hold the largest single item along each axis.
  const minL = Math.max(...items.map((i) => Math.min(i.dim.l, i.dim.w, i.dim.h)));
  const maxItemL = Math.max(...items.map((i) => Math.max(i.dim.l, i.dim.w, i.dim.h)));
  void minL;

  // Scaled variants of the current box
  const scales = [0.6, 0.75, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];
  for (const s of scales) {
    push(
      {
        l: Math.max(maxItemL, +(current.l * s).toFixed(2)),
        w: Math.max(maxItemL, +(current.w * s).toFixed(2)),
        h: Math.max(maxItemL, +(current.h * s).toFixed(2)),
      },
      `Scaled ×${s}`,
    );
  }

  // Snap-to-item-multiples (relative to the largest item) for tight fits
  const ref = items.reduce((a, b) =>
    a.dim.l * a.dim.w * a.dim.h >= b.dim.l * b.dim.w * b.dim.h ? a : b,
  ).dim;
  for (const a of [2, 3, 4, 5]) {
    for (const b of [2, 3, 4, 5]) {
      for (const c of [1, 2, 3, 4]) {
        push(
          { l: ref.l * a, w: ref.w * b, h: ref.h * c },
          `Snug ${a}×${b}×${c}`,
        );
      }
    }
  }

  return out;
}

export function suggestBoxes(
  items: ItemType[],
  currentBox: Dim3,
  maxBoxWeight = 0,
  stockBoxes: { name: string; dim: Dim3 }[] = [],
): BoxSuggestion[] {
  if (!items.length) return [];
  const candidates = candidateBoxes(items, currentBox);
  const results: BoxSuggestion[] = [];

  const baseline = pack({ items, box: currentBox, maxBoxWeight });

  // 1) Stock boxes — always evaluate and surface, even if not strictly better,
  //    because the user can only ship what they actually have.
  for (const sb of stockBoxes) {
    if (sb.dim.l <= 0 || sb.dim.w <= 0 || sb.dim.h <= 0) continue;
    const r = pack({ items, box: sb.dim, maxBoxWeight });
    if (r.itemsPerBox === 0) continue;
    let reason = "In stock";
    if (r.boxesNeeded < baseline.boxesNeeded) {
      reason = `In stock · fewer boxes (${baseline.boxesNeeded} → ${r.boxesNeeded})`;
    } else if (
      r.boxesNeeded === baseline.boxesNeeded &&
      r.utilization > baseline.utilization + 0.02
    ) {
      reason = `In stock · +${((r.utilization - baseline.utilization) * 100).toFixed(1)}% utilization`;
    } else if (r.boxesNeeded === baseline.boxesNeeded) {
      reason = "In stock · matches current";
    } else {
      reason = `In stock · ${r.boxesNeeded} boxes needed`;
    }
    results.push({
      box: sb.dim,
      itemsPerBox: r.itemsPerBox,
      boxesNeeded: r.boxesNeeded,
      utilization: r.utilization,
      label: sb.name,
      reason,
      inStock: true,
    });
  }

  for (const { dim, label } of candidates) {
    if (dim.l <= 0 || dim.w <= 0 || dim.h <= 0) continue;
    const r = pack({ items, box: dim, maxBoxWeight });
    if (r.itemsPerBox === 0) continue;

    let reason = "";
    if (r.boxesNeeded < baseline.boxesNeeded) {
      reason = `Fewer boxes (${baseline.boxesNeeded} → ${r.boxesNeeded})`;
    } else if (
      r.boxesNeeded === baseline.boxesNeeded &&
      r.utilization > baseline.utilization + 0.02
    ) {
      reason = `Higher utilization (+${((r.utilization - baseline.utilization) * 100).toFixed(1)}%)`;
    } else {
      continue;
    }

    results.push({
      box: dim,
      itemsPerBox: r.itemsPerBox,
      boxesNeeded: r.boxesNeeded,
      utilization: r.utilization,
      label,
      reason,
    });
  }

  // Rank: in-stock first (so warehouse-ready options surface), then fewer
  // boxes, then higher utilization, then smaller box volume.
  results.sort((a, b) => {
    if (!!a.inStock !== !!b.inStock) return a.inStock ? -1 : 1;
    if (a.boxesNeeded !== b.boxesNeeded) return a.boxesNeeded - b.boxesNeeded;
    if (Math.abs(a.utilization - b.utilization) > 0.001)
      return b.utilization - a.utilization;
    return a.box.l * a.box.w * a.box.h - b.box.l * b.box.w * b.box.h;
  });

  // Dedupe near-identical (but always keep distinct in-stock entries) and cap.
  const unique: BoxSuggestion[] = [];
  for (const s of results) {
    if (
      s.inStock ||
      !unique.some(
        (u) =>
          u.boxesNeeded === s.boxesNeeded &&
          Math.abs(u.utilization - s.utilization) < 0.005,
      )
    ) {
      unique.push(s);
    }
    if (unique.length >= 8) break;
  }
  return unique;
}
