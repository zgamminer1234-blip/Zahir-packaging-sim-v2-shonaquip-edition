export interface CatalogItem {
  id: string;
  name: string;
  l: number; // cm
  w: number; // cm
  h: number; // cm
  builtin?: boolean;
  /** Optional human-readable dimensions (e.g. when the source has ranges like "17.5-24"). */
  displayDims?: string;
}

const KEY = "packing-engine.catalog.v1";

// Seeded library — Length_cm, Width_cm, Height_cm, Item_Name
const SEED: Omit<CatalogItem, "id">[] = [
  { name: "Footplate Large", l: 22, w: 16, h: 8, builtin: true },
  { name: "Legrest Tube Upper", l: 40, w: 2.5, h: 2.5, builtin: true },
  { name: "Legrest Tube Lower", l: 35, w: 2.5, h: 2.5, builtin: true },
  { name: "Footrest Hinge Block", l: 8, w: 5, h: 2, builtin: true },
  { name: "Footrest Angle Bracket", l: 6, w: 4, h: 1, builtin: true },
  { name: "Footrest Stop Block", l: 5, w: 3, h: 1, builtin: true },
  { name: "Headrest Cushion BABY BUGGY", l: 25, w: 18, h: 6, builtin: true },
  { name: "Headrest Cushion SMALL/MED/LARGE BUGGY", l: 25, w: 15, h: 8, builtin: true },
  { name: "Headrest Rod 12mm", l: 30, w: 1.2, h: 1.2, builtin: true },
  { name: "Headrest Rod 10mm", l: 25, w: 1, h: 1, builtin: true },
  { name: "Headrest Clamp Block", l: 6, w: 5, h: 4, builtin: true },
  { name: "Headrest Mount Plate", l: 7, w: 4, h: 1, builtin: true },
  { name: "Ball Joint Adjuster", l: 5, w: 5, h: 2, builtin: true },
  { name: "Rear Wheel 24in", l: 61, w: 61, h: 2.5, builtin: true },
  { name: "Rear Wheel 20in", l: 50, w: 50, h: 2.5, builtin: true },
  { name: "Wheel 10in", l: 25, w: 25, h: 5, builtin: true },
  { name: "Caster Wheel 8in", l: 20, w: 5, h: 5, builtin: true },
  { name: "Tyre 24in", l: 61, w: 61, h: 3, builtin: true },
  { name: "Tyre 20in", l: 50, w: 50, h: 3, builtin: true },
  { name: "Solid Caster Tyre", l: 20, w: 5, h: 2, builtin: true },
  { name: "Wheel Hub", l: 10, w: 3, h: 3, builtin: true },
  { name: "Bearing Housing", l: 6, w: 6, h: 1, builtin: true },
  { name: "Quick Release Axle 12mm", l: 15, w: 1.2, h: 1.2, builtin: true },
  { name: "Solid Axle Rod", l: 12, w: 1, h: 1, builtin: true },
  { name: "Axle Spacer", l: 5, w: 2, h: 2, builtin: true },
  { name: "Axle Sleeve", l: 6, w: 2, h: 2, builtin: true },
  { name: "Axle Lock Button Unit", l: 2, w: 2, h: 2, builtin: true },
  { name: "Axle End Cap", l: 4, w: 4, h: 1, builtin: true },
  { name: "Armrest Pad", l: 35, w: 8, h: 4, builtin: true },
  { name: "Armrest Tube", l: 30, w: 2.5, h: 2.5, builtin: true },
  { name: "Armrest Bracket", l: 6, w: 4, h: 1, builtin: true },
  { name: "Armrest Height Block", l: 5, w: 3, h: 1, builtin: true },
  { name: "Brake Assembly", l: 20, w: 5, h: 5, builtin: true },
  { name: "Brake Lever", l: 15, w: 3, h: 3, builtin: true },
  { name: "Brake Shoe", l: 10, w: 3, h: 2, builtin: true },
  { name: "Brake Clamp", l: 8, w: 2, h: 2, builtin: true },
  { name: "Brake Rod", l: 12, w: 1, h: 1, builtin: true },
  { name: "Lateral Support Pad", l: 25, w: 10, h: 5, builtin: true },
  { name: "Hip Support Pad", l: 20, w: 8, h: 4, builtin: true },
  { name: "Chest Strap", l: 30, w: 5, h: 1, builtin: true },
  { name: "Pelvic Belt", l: 25, w: 5, h: 1, builtin: true },
  { name: "Buckle Assembly", l: 10, w: 5, h: 2, builtin: true },
  { name: "Bolt Kit M6 M8 Mixed", l: 5, w: 5, h: 5, builtin: true },
  { name: "Fastener Pack M5", l: 3, w: 3, h: 2, builtin: true },
  { name: "Nut and Washer Pack", l: 2, w: 2, h: 1, builtin: true },
  { name: "Plastic End Cap", l: 4, w: 2, h: 2, builtin: true },
  { name: "Tube Insert Plug", l: 3, w: 3, h: 1, builtin: true },
  { name: "Adjustment Knob", l: 5, w: 2, h: 1, builtin: true },
  { name: "Tube Clamp 25mm", l: 6, w: 5, h: 3, builtin: true },
  { name: "Tube Clamp 19mm", l: 5, w: 4, h: 3, builtin: true },
  { name: "Angle Adjustable Joint", l: 6, w: 4, h: 2, builtin: true },
  { name: "T Joint Connector", l: 5, w: 3, h: 2, builtin: true },
  { name: "L Bracket Connector", l: 4, w: 3, h: 2, builtin: true },

  // Tess backrests — dim ranges collapsed to upper bound for safe packing.
  { name: "TessBack 8in 24cmH",  l: 15, w: 24,   h: 24, builtin: true, displayDims: "15 × 17.5-24 × 24" },
  { name: "TessBack 8in 30cmH",  l: 15, w: 22.5, h: 30, builtin: true, displayDims: "15 × 17-22.5 × 30" },
  { name: "TessBack 10in 24cmH", l: 15, w: 26,   h: 24, builtin: true, displayDims: "15 × 18-26 × 24" },
  { name: "TessBack 10in 30cmH", l: 15, w: 25,   h: 30, builtin: true, displayDims: "15 × 16-25 × 30" },
  { name: "TessBack 10in 34cmH", l: 15, w: 25,   h: 34, builtin: true, displayDims: "15 × 16-25 × 34" },
  { name: "TessBack 12in Kids 24cmH",  l: 15, w: 27.5, h: 24, builtin: true, displayDims: "15 × 21.5-27.5 × 24" },
  { name: "TessBack 12in Kids 30cmH",  l: 15, w: 29,   h: 30, builtin: true, displayDims: "15 × 21-29 × 30" },
  { name: "TessBack 12in Kids 34cmH",  l: 15, w: 26.5, h: 34, builtin: true, displayDims: "15 × 18-26.5 × 34" },
  { name: "TessBack 12in Adult 30cmH", l: 15, w: 29,   h: 30, builtin: true, displayDims: "15 × 21-29 × 30" },
  { name: "TessBack 12in Adult 34cmH", l: 20, w: 30.5, h: 34, builtin: true, displayDims: "15-20 × 24.5-30.5 × 34" },
  { name: "TessBack 12in Adult 44cmH", l: 20, w: 30,   h: 44, builtin: true, displayDims: "15-20 × 24-30 × 44" },
  { name: "TessBack 14in 34cmH", l: 20, w: 33.5, h: 34, builtin: true, displayDims: "15-20 × 27-33.5 × 34" },
  { name: "TessBack 14in 44cmH", l: 20, w: 31.5, h: 44, builtin: true, displayDims: "15-20 × 25.5-31.5 × 44" },
  { name: "TessBack 14in 60cmH", l: 20, w: 34,   h: 60, builtin: true, displayDims: "15-20 × 26-34 × 60" },
  { name: "TessBack 16in 34cmH", l: 20, w: 39,   h: 34, builtin: true, displayDims: "15-20 × 32-39 × 34" },
  { name: "TessBack 16in 44cmH", l: 20, w: 39,   h: 44, builtin: true, displayDims: "15-20 × 32.5-39 × 44" },
  { name: "TessBack 16in 60cmH", l: 20, w: 41.5, h: 60, builtin: true, displayDims: "15-20 × 33.5-41.5 × 60" },
  { name: "TessBack 18in 34cmH", l: 20, w: 44.5, h: 34, builtin: true, displayDims: "15-20 × 37.5-44.5 × 34" },
  { name: "TessBack 18in 44cmH", l: 20, w: 45,   h: 44, builtin: true, displayDims: "15-20 × 37-45 × 44" },
  { name: "TessBack 18in 60cmH", l: 20, w: 47,   h: 60, builtin: true, displayDims: "15-20 × 37-47 × 60" },
  { name: "TessBack 20in 34cmH", l: 20, w: 48,   h: 34, builtin: true, displayDims: "15-20 × 41-48 × 34" },
  { name: "TessBack 20in 44cmH", l: 20, w: 48,   h: 44, builtin: true, displayDims: "15-20 × 39-48 × 44" },
  { name: "TessBack 20in 60cmH", l: 20, w: 52,   h: 60, builtin: true, displayDims: "15-20 × 41-52 × 60" },

  // Buggy cover sets — upper bounds.
  { name: "BuggyCoverSet Small 8-10in",  l: 110, w: 55, h: 110, builtin: true, displayDims: "90-110 × 45-55 × 90-110" },
  { name: "BuggyCoverSet Medium 12-14in", l: 120, w: 65, h: 120, builtin: true, displayDims: "100-120 × 50-65 × 100-120" },
  { name: "BuggyCoverSet Large 16-18in", l: 130, w: 75, h: 130, builtin: true, displayDims: "110-130 × 60-75 × 110-130" },
  { name: "BuggyCoverSet XLarge 18-20in", l: 140, w: 85, h: 140, builtin: true, displayDims: "120-140 × 70-85 × 120-140" },

  // Pressure-care cushions.
  { name: "PressureCareCushion 12in", l: 30, w: 40, h: 10, builtin: true, displayDims: "30 × 30-40 × 5-10" },
  { name: "PressureCareCushion 14in", l: 35, w: 45, h: 10, builtin: true, displayDims: "35 × 25-45 × 5-10" },
  { name: "PressureCareCushion 16in", l: 40, w: 45, h: 10, builtin: true, displayDims: "40 × 35-45 × 5-10" },
  { name: "PressureCareCushion 18in", l: 45, w: 45, h: 10, builtin: true, displayDims: "45 × 35-45 × 5-10" },
  { name: "PressureCareCushion 20in", l: 50, w: 50, h: 10, builtin: true, displayDims: "50 × 40-50 × 5-10" },

  // Pelvic straps
  { name: "PelvicStrap Small 8-10in",  l: 80,  w: 5, h: 1, builtin: true, displayDims: "50-80 × 3-5 × 1" },
  { name: "PelvicStrap Medium 12-14in", l: 100, w: 5, h: 1, builtin: true, displayDims: "60-100 × 3-5 × 1" },
  { name: "PelvicStrap Large 16-18in", l: 120, w: 5, h: 1, builtin: true, displayDims: "80-120 × 3-5 × 1" },
  { name: "PelvicStrap XLarge 18-20in", l: 140, w: 5, h: 1, builtin: true, displayDims: "90-140 × 3-5 × 1" },

  // Thigh straps
  { name: "ThighStrap Small 8-10in",   l: 70,  w: 5, h: 1, builtin: true, displayDims: "40-70 × 3-5 × 1" },
  { name: "ThighStrap Medium 12-14in", l: 90,  w: 5, h: 1, builtin: true, displayDims: "50-90 × 3-5 × 1" },
  { name: "ThighStrap Large 16-18in",  l: 110, w: 5, h: 1, builtin: true, displayDims: "70-110 × 3-5 × 1" },
  { name: "ThighStrap XLarge 18-20in", l: 130, w: 5, h: 1, builtin: true, displayDims: "80-130 × 3-5 × 1" },

  // Knee straps
  { name: "KneeStrap Small 8-10in",    l: 60,  w: 5, h: 1, builtin: true, displayDims: "35-60 × 3-5 × 1" },
  { name: "KneeStrap Medium 12-14in",  l: 75,  w: 5, h: 1, builtin: true, displayDims: "45-75 × 3-5 × 1" },
  { name: "KneeStrap Large 16-18in",   l: 95,  w: 5, h: 1, builtin: true, displayDims: "60-95 × 3-5 × 1" },
  { name: "KneeStrap XLarge 18-20in",  l: 110, w: 5, h: 1, builtin: true, displayDims: "70-110 × 3-5 × 1" },

  // Arm straps
  { name: "ArmStrap Small 8-10in",    l: 50, w: 4, h: 1, builtin: true, displayDims: "25-50 × 2-4 × 1" },
  { name: "ArmStrap Medium 12-14in",  l: 60, w: 4, h: 1, builtin: true, displayDims: "30-60 × 2-4 × 1" },
  { name: "ArmStrap Large 16-18in",   l: 70, w: 4, h: 1, builtin: true, displayDims: "40-70 × 2-4 × 1" },
  { name: "ArmStrap XLarge 18-20in",  l: 80, w: 4, h: 1, builtin: true, displayDims: "50-80 × 2-4 × 1" },

  // Butterfly harnesses
  { name: "ButterflyHarness Small 8-10in",   l: 90,  w: 5, h: 1, builtin: true, displayDims: "60-90 × 3-5 × 1" },
  { name: "ButterflyHarness Medium 12-14in", l: 110, w: 5, h: 1, builtin: true, displayDims: "70-110 × 3-5 × 1" },
  { name: "ButterflyHarness Large 16-18in",  l: 130, w: 5, h: 1, builtin: true, displayDims: "90-130 × 3-5 × 1" },
  { name: "ButterflyHarness XLarge 18-20in", l: 150, w: 5, h: 1, builtin: true, displayDims: "100-150 × 3-5 × 1" },

  // Therapy blocks
  { name: "TherapyBlock Small",  l: 20, w: 20, h: 10, builtin: true },
  { name: "TherapyBlock Medium", l: 30, w: 30, h: 15, builtin: true },
  { name: "TherapyBlock Large",  l: 40, w: 40, h: 20, builtin: true },
  { name: "TherapyBlock XLarge", l: 50, w: 50, h: 25, builtin: true },

  // Therapy wedges
  { name: "TherapyWedge Small",  l: 30, w: 30, h: 10, builtin: true },
  { name: "TherapyWedge Medium", l: 40, w: 40, h: 15, builtin: true },
  { name: "TherapyWedge Large",  l: 50, w: 50, h: 20, builtin: true },
  { name: "TherapyWedge XLarge", l: 60, w: 60, h: 25, builtin: true },

  // Abduction wedges
  { name: "AbductionWedge Small",  l: 20, w: 15, h: 10, builtin: true },
  { name: "AbductionWedge Medium", l: 25, w: 20, h: 15, builtin: true },
  { name: "AbductionWedge Large",  l: 30, w: 25, h: 20, builtin: true },

  // Positioning ramps
  { name: "PositioningRamp Small",  l: 40, w: 30, h: 10, builtin: true },
  { name: "PositioningRamp Medium", l: 50, w: 35, h: 15, builtin: true },
  { name: "PositioningRamp Large",  l: 60, w: 40, h: 20, builtin: true },

  // Lateral / headrest / abduction / adduction (positioning)
  { name: "LateralSupportPad Small 8-10in",   l: 15, w: 10, h: 8,  builtin: true },
  { name: "LateralSupportPad Medium 12-14in", l: 20, w: 12, h: 10, builtin: true },
  { name: "LateralSupportPad Large 16-18in",  l: 25, w: 15, h: 12, builtin: true },
  { name: "Headrest Small 8-10in",   l: 20, w: 15, h: 10, builtin: true },
  { name: "Headrest Medium 12-14in", l: 25, w: 18, h: 12, builtin: true },
  { name: "Headrest Large 16-20in",  l: 30, w: 20, h: 15, builtin: true },
  { name: "AbductionBlock Small 8-10in",   l: 15, w: 10, h: 10, builtin: true },
  { name: "AbductionBlock Medium 12-14in", l: 20, w: 12, h: 12, builtin: true },
  { name: "AbductionBlock Large 16-20in",  l: 25, w: 15, h: 15, builtin: true },
  { name: "AdductionPad Small 8-10in",   l: 15, w: 8,  h: 8,  builtin: true },
  { name: "AdductionPad Medium 12-14in", l: 20, w: 10, h: 10, builtin: true },
  { name: "AdductionPad Large 16-20in",  l: 25, w: 12, h: 12, builtin: true },

  // Chest harnesses
  { name: "ChestHarness Small 8-10in",   l: 60,  w: 5, h: 1, builtin: true, displayDims: "40-60 × 3-5 × 1" },
  { name: "ChestHarness Medium 12-14in", l: 80,  w: 5, h: 1, builtin: true, displayDims: "50-80 × 3-5 × 1" },
  { name: "ChestHarness Large 16-20in",  l: 110, w: 5, h: 1, builtin: true, displayDims: "70-110 × 3-5 × 1" },

  // Mobility
  { name: "RearWheel 12in", l: 30, w: 30, h: 5, builtin: true },
  { name: "RearWheel 16in", l: 40, w: 40, h: 5, builtin: true },
  { name: "RearWheel 20in (Mobility)", l: 50, w: 50, h: 5, builtin: true },
  { name: "FrontCastor 4in", l: 10, w: 10, h: 5, builtin: true },
  { name: "FrontCastor 5in", l: 12, w: 12, h: 5, builtin: true },
  { name: "FrontCastor 6in", l: 15, w: 15, h: 5, builtin: true },
  { name: "WheelBrake Standard", l: 15, w: 5, h: 5, builtin: true },
  { name: "AntiTipBar Standard", l: 25, w: 5, h: 5, builtin: true },
  { name: "Footrest Standard", l: 20, w: 15, h: 5, builtin: true },
  { name: "PushHandle Standard", l: 30, w: 10, h: 5, builtin: true },

  // Hardware
  { name: "MountingClamp Standard", l: 8, w: 5, h: 5, builtin: true },
  { name: "AdjustmentKnob Standard", l: 5, w: 5, h: 3, builtin: true },
  { name: "QuickReleasePin Standard", l: 8, w: 2, h: 2, builtin: true },
  { name: "BoltKit Standard", l: 5, w: 5, h: 2, builtin: true },
  { name: "MountingBracket Standard", l: 10, w: 5, h: 5, builtin: true },
  { name: "RailSystem Standard", l: 30, w: 5, h: 5, builtin: true },

  // Covers
  { name: "CushionCover Small 8-10in",   l: 30, w: 30, h: 5, builtin: true },
  { name: "CushionCover Medium 12-14in", l: 40, w: 40, h: 5, builtin: true },
  { name: "CushionCover Large 16-20in",  l: 45, w: 45, h: 5, builtin: true },
  { name: "IncontinenceCover Standard", l: 40, w: 40, h: 5, builtin: true },
  { name: "HeadrestCover Standard", l: 25, w: 20, h: 5, builtin: true },
  { name: "StrapPaddingCover Standard", l: 15, w: 5, h: 1, builtin: true },
  { name: "SeatLiner Standard", l: 45, w: 45, h: 5, builtin: true },

  // Fully assembled frames / buggies
  { name: "Standing Frame (fully assembled)", l: 82, w: 70, h: 100, builtin: true },
  { name: "Sully + Backrest (fully assembled)", l: 80, w: 40, h: 25, builtin: true },
  { name: "Basic Folding Frame + Backrest (fully assembled)", l: 55, w: 55, h: 60, builtin: true },
  { name: "Madiba2go Baby - Med (fully assembled)", l: 85, w: 60, h: 40, builtin: true },
  { name: "Madiba Buggy Baby & Small (fully assembled)", l: 65, w: 53, h: 83, builtin: true },
];

const seeded = (): CatalogItem[] =>
  SEED.map((s, i) => ({ ...s, id: `seed-${i}` }));

function loadUser(): CatalogItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveUser(items: CatalogItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

export function loadCatalog(): CatalogItem[] {
  // User edits/additions take precedence over seed entries with the same id.
  const user = loadUser();
  const userById = new Map(user.map((u) => [u.id, u]));
  const merged: CatalogItem[] = [];
  for (const s of seeded()) {
    merged.push(userById.get(s.id) ?? s);
    userById.delete(s.id);
  }
  // Remaining user-only items (custom additions)
  for (const u of userById.values()) merged.push(u);
  return merged;
}

export function addCatalogItem(item: Omit<CatalogItem, "id" | "builtin">): CatalogItem {
  const user = loadUser();
  const next: CatalogItem = {
    ...item,
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  user.push(next);
  saveUser(user);
  return next;
}

export function updateCatalogItem(id: string, patch: Partial<Omit<CatalogItem, "id">>): void {
  const user = loadUser();
  const idx = user.findIndex((u) => u.id === id);
  if (idx >= 0) {
    user[idx] = { ...user[idx], ...patch };
    saveUser(user);
    return;
  }
  // Editing a seeded item — store as an override entry under the same id.
  const seed = seeded().find((s) => s.id === id);
  if (seed) {
    user.push({ ...seed, ...patch, builtin: true });
    saveUser(user);
  }
}

export function deleteCatalogItem(id: string): boolean {
  // Only user-added items can be deleted; seeded items can be reset instead.
  const user = loadUser();
  const filtered = user.filter((u) => u.id !== id || u.builtin);
  if (filtered.length === user.length) return false;
  saveUser(filtered);
  return true;
}

export function resetCatalogItem(id: string): void {
  const user = loadUser().filter((u) => u.id !== id);
  saveUser(user);
}