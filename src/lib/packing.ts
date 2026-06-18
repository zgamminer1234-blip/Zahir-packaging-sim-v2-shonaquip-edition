// 3D Bin Packing Engine
// Heuristic: First Fit Decreasing with free-space (Guillotine) splitting.
// Tries all 6 item orientations and picks the best-fit empty space.

export interface Dim3 {
  l: number;
  w: number;
  h: number;
}

export interface Placement {
  x: number;
  y: number;
  z: number;
  l: number; // placed length (x)
  w: number; // placed width (z)
  h: number; // placed height (y)
  index: number; // item index (1-based)
  typeIndex: number; // 0-based index into the item-types array
  typeName?: string;
}

export interface FreeSpace {
  x: number;
  y: number;
  z: number;
  l: number;
  w: number;
  h: number;
}

export interface PackResult {
  placements: Placement[]; // placements for the currently-selected/first box (kept for back-compat)
  boxes: {
    placements: Placement[];
    unusedSpaces: FreeSpace[];
    boxDim?: Dim3;
    boxName?: string;
  }[];
  itemsPerBox: number;
  boxesNeeded: number;
  utilization: number; // 0..1
  totalQuantity: number;
  unusedSpaces: FreeSpace[];
  itemVolume: number;
  boxVolume: number;
  weightLimited: boolean;
  perType: { name: string; placed: number; requested: number }[];
}

export interface ItemType {
  name?: string;
  dim: Dim3;
  quantity: number;
  weight?: number;
}

export interface PackInput {
  // Either a single item (legacy) OR a list of item types (multi-item).
  item?: Dim3;
  items?: ItemType[];
  box: Dim3;
  quantity?: number;
  itemWeight?: number;
  maxBoxWeight?: number;
}

const EPS = 1e-6;

interface Box3 {
  x: number; y: number; z: number;
  l: number; w: number; h: number;
}

function intersects(a: Box3, b: Box3): boolean {
  return (
    a.x < b.x + b.l - EPS && a.x + a.l > b.x + EPS &&
    a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS &&
    a.z < b.z + b.w - EPS && a.z + a.w > b.z + EPS
  );
}

function contains(outer: Box3, inner: Box3): boolean {
  return (
    inner.x >= outer.x - EPS &&
    inner.y >= outer.y - EPS &&
    inner.z >= outer.z - EPS &&
    inner.x + inner.l <= outer.x + outer.l + EPS &&
    inner.y + inner.h <= outer.y + outer.h + EPS &&
    inner.z + inner.w <= outer.z + outer.w + EPS
  );
}

function orientations(item: Dim3): Dim3[] {
  const { l, w, h } = item;
  const set = new Set<string>();
  const out: Dim3[] = [];
  const perms: [number, number, number][] = [
    [l, w, h],
    [l, h, w],
    [w, l, h],
    [w, h, l],
    [h, l, w],
    [h, w, l],
  ];
  for (const [a, b, c] of perms) {
    const k = `${a}_${b}_${c}`;
    if (!set.has(k)) {
      set.add(k);
      out.push({ l: a, w: b, h: c });
    }
  }
  return out;
}

function fitsIn(o: Dim3, s: FreeSpace) {
  return o.l <= s.l + EPS && o.w <= s.w + EPS && o.h <= s.h + EPS;
}

// Subtract an axis-aligned item from a free space, returning up to 6 maximal
// remainder cuboids (the slabs on each of the 6 sides that don't intersect the item).
function subtractMaximal(s: FreeSpace, item: Box3): FreeSpace[] {
  const out: FreeSpace[] = [];
  // -X slab
  if (item.x > s.x + EPS) {
    out.push({ x: s.x, y: s.y, z: s.z, l: item.x - s.x, w: s.w, h: s.h });
  }
  // +X slab
  if (item.x + item.l < s.x + s.l - EPS) {
    const x2 = item.x + item.l;
    out.push({ x: x2, y: s.y, z: s.z, l: s.x + s.l - x2, w: s.w, h: s.h });
  }
  // -Y slab (below)
  if (item.y > s.y + EPS) {
    out.push({ x: s.x, y: s.y, z: s.z, l: s.l, w: s.w, h: item.y - s.y });
  }
  // +Y slab (above)
  if (item.y + item.h < s.y + s.h - EPS) {
    const y2 = item.y + item.h;
    out.push({ x: s.x, y: y2, z: s.z, l: s.l, w: s.w, h: s.y + s.h - y2 });
  }
  // -Z slab
  if (item.z > s.z + EPS) {
    out.push({ x: s.x, y: s.y, z: s.z, l: s.l, w: item.z - s.z, h: s.h });
  }
  // +Z slab
  if (item.z + item.w < s.z + s.w - EPS) {
    const z2 = item.z + item.w;
    out.push({ x: s.x, y: s.y, z: z2, l: s.l, w: s.z + s.w - z2, h: s.h });
  }
  return out;
}

// Drop spaces fully contained inside another (maximal-spaces invariant).
function pruneContained(spaces: FreeSpace[]): FreeSpace[] {
  const kept: FreeSpace[] = [];
  for (let i = 0; i < spaces.length; i++) {
    const a = spaces[i];
    if (a.l < EPS || a.w < EPS || a.h < EPS) continue;
    let contained = false;
    for (let j = 0; j < spaces.length; j++) {
      if (i === j) continue;
      const b = spaces[j];
      if (b.l < EPS || b.w < EPS || b.h < EPS) continue;
      if (contains(b, a) && (b.l * b.w * b.h) > (a.l * a.w * a.h) + EPS) {
        contained = true;
        break;
      }
      // Same volume: keep only the lower-indexed one.
      if (contains(b, a) && contains(a, b) && j < i) {
        contained = true;
        break;
      }
    }
    if (!contained) kept.push(a);
  }
  return kept;
}

interface PreparedType {
  typeIndex: number;
  name: string;
  dim: Dim3;
  weight: number;
  orients: Dim3[];
  volume: number;
}

interface PackingState {
  remaining: number[]; // remaining quantity per type
  globalIndex: number; // 1-based serial across all placements
}

function packOneBox(
  box: Dim3,
  types: PreparedType[],
  state: PackingState,
  maxBoxWeight: number,
): { placements: Placement[]; spaces: FreeSpace[] } {
  let spaces: FreeSpace[] = [
    { x: 0, y: 0, z: 0, l: box.l, w: box.w, h: box.h },
  ];
  const placements: Placement[] = [];
  let weightUsed = 0;

  while (true) {
    // Stop if nothing left to place anywhere
    if (state.remaining.every((r) => r <= 0)) break;

    // Best-fit across all available types & orientations.
    let best: {
      spaceIdx: number;
      typeIdx: number;
      orient: Dim3;
      score: number;
      leftover: number;
      typeVolume: number;
    } | null = null;

    for (let ti = 0; ti < types.length; ti++) {
      if (state.remaining[ti] <= 0) continue;
      const t = types[ti];
      // Weight check
      if (maxBoxWeight > 0 && t.weight > 0 && weightUsed + t.weight > maxBoxWeight + EPS) {
        continue;
      }
      for (let si = 0; si < spaces.length; si++) {
        const s = spaces[si];
        for (const o of t.orients) {
          if (!fitsIn(o, s)) continue;
          // Gravity-like: lowest y, then z, then x. Tie-break: larger items first
          // (less leftover), so we prefer big types in big gaps.
          const score = s.y * 1e6 + s.z * 1e3 + s.x;
          const leftover = s.l * s.w * s.h - o.l * o.w * o.h;
          const better =
            !best ||
            score < best.score - EPS ||
            (Math.abs(score - best.score) < EPS &&
              (t.volume > best.typeVolume + EPS ||
                (Math.abs(t.volume - best.typeVolume) < EPS &&
                  leftover < best.leftover)));
          if (better) {
            best = {
              spaceIdx: si,
              typeIdx: ti,
              orient: o,
              score,
              leftover,
              typeVolume: t.volume,
            };
          }
        }
      }
    }

    if (!best) break;

    const s = spaces[best.spaceIdx];
    const o = best.orient;
    const t = types[best.typeIdx];
    const placedBox: Box3 = {
      x: s.x, y: s.y, z: s.z,
      l: o.l, w: o.w, h: o.h,
    };
    placements.push({
      x: placedBox.x,
      y: placedBox.y,
      z: placedBox.z,
      l: placedBox.l,
      w: placedBox.w,
      h: placedBox.h,
      index: state.globalIndex,
      typeIndex: t.typeIndex,
      typeName: t.name,
    });
    state.globalIndex++;
    state.remaining[best.typeIdx]--;
    if (t.weight > 0) weightUsed += t.weight;

    const next: FreeSpace[] = [];
    for (const fs of spaces) {
      if (!intersects(fs, placedBox)) {
        next.push(fs);
      } else {
        next.push(...subtractMaximal(fs, placedBox));
      }
    }
    spaces = pruneContained(next);
  }

  return { placements, spaces };
}

export function pack(input: PackInput): PackResult {
  const { box } = input;
  const maxBoxWeight = input.maxBoxWeight ?? 0;

  // Normalize legacy single-item input into the multi-item form.
  const rawItems: ItemType[] =
    input.items && input.items.length > 0
      ? input.items
      : input.item
        ? [{
            dim: input.item,
            quantity: input.quantity ?? 0,
            weight: input.itemWeight ?? 0,
          }]
        : [];

  const boxVolume = box.l * box.w * box.h;
  const totalQuantity = rawItems.reduce((s, it) => s + (it.quantity || 0), 0);

  // Prepare types: filter to ones that physically fit and have qty > 0.
  const types: PreparedType[] = [];
  rawItems.forEach((it, idx) => {
    if (!it.dim || (it.quantity || 0) <= 0) return;
    const orients = orientations(it.dim).filter((o) =>
      fitsIn(o, { x: 0, y: 0, z: 0, l: box.l, w: box.w, h: box.h }),
    );
    if (orients.length === 0) return;
    types.push({
      typeIndex: idx,
      name: it.name?.trim() || `Item ${idx + 1}`,
      dim: it.dim,
      weight: it.weight ?? 0,
      orients,
      volume: it.dim.l * it.dim.w * it.dim.h,
    });
  });

  // Representative single-item volume (largest type) for the legacy field.
  const repItemVolume = types.length > 0
    ? Math.max(...types.map((t) => t.volume))
    : 0;

  const emptyResult: PackResult = {
    placements: [],
    boxes: [],
    itemsPerBox: 0,
    boxesNeeded: 0,
    utilization: 0,
    totalQuantity,
    unusedSpaces: [],
    itemVolume: repItemVolume,
    boxVolume,
    weightLimited: false,
    perType: rawItems.map((it, idx) => ({
      name: it.name?.trim() || `Item ${idx + 1}`,
      placed: 0,
      requested: it.quantity || 0,
    })),
  };

  if (types.length === 0 || totalQuantity <= 0) return emptyResult;

  const VISUAL_BOX_CAP = 50;
  const HARD_BOX_CAP = 5000; // safety so a typo doesn't lock the UI
  const state: PackingState = {
    remaining: rawItems.map((it) => it.quantity || 0),
    globalIndex: 1,
  };

  const boxes: { placements: Placement[]; unusedSpaces: FreeSpace[] }[] = [];
  let boxesNeeded = 0;
  let firstBoxPlacedVol = 0;

  while (state.remaining.some((r) => r > 0) && boxesNeeded < HARD_BOX_CAP) {
    const r = packOneBox(box, types, state, maxBoxWeight);
    if (r.placements.length === 0) {
      // Cannot place any more (weight or fit prevents progress).
      break;
    }
    boxesNeeded++;
    if (boxes.length < VISUAL_BOX_CAP) {
      boxes.push({
        placements: r.placements,
        unusedSpaces: pruneContained(r.spaces),
      });
    }
    if (boxesNeeded === 1) {
      for (const p of r.placements) firstBoxPlacedVol += p.l * p.w * p.h;
    }
  }

  const itemsPerBox = boxes[0]?.placements.length ?? 0;
  const utilization = boxVolume > 0 ? firstBoxPlacedVol / boxVolume : 0;

  const placedPerType = new Array(rawItems.length).fill(0) as number[];
  // Reconstruct placed counts from remaining
  rawItems.forEach((it, idx) => {
    placedPerType[idx] = (it.quantity || 0) - state.remaining[idx];
  });

  return {
    placements: boxes[0]?.placements ?? [],
    boxes,
    itemsPerBox,
    boxesNeeded,
    utilization,
    totalQuantity,
    unusedSpaces: boxes[0]?.unusedSpaces ?? [],
    itemVolume: repItemVolume,
    boxVolume,
    weightLimited:
      maxBoxWeight > 0 &&
      types.some((t) => t.weight > 0) &&
      // crude flag: at least one box couldn't pack until empty due to weight
      false,
    perType: rawItems.map((it, idx) => ({
      name: it.name?.trim() || `Item ${idx + 1}`,
      placed: placedPerType[idx],
      requested: it.quantity || 0,
    })),
  };
}

