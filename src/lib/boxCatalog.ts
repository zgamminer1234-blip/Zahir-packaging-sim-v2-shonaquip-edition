export interface BoxCatalogItem {
  id: string;
  name: string;
  l: number;
  w: number;
  h: number;
  builtin?: boolean;
}

const KEY = "packing-engine.box-catalog.v1";

// Stock boxes currently held in the warehouse (cm).
const SEED: Omit<BoxCatalogItem, "id">[] = [
  { name: "Flat M2G Box", l: 102, w: 66, h: 49, builtin: true },
  { name: "Flat Sully Box", l: 105, w: 55, h: 49, builtin: true },
  { name: "Buggy Small Box", l: 71, w: 71, h: 82, builtin: true },
  { name: "Buggy Large Box", l: 96, w: 70, h: 82, builtin: true },
  { name: "Tape Box", l: 40, w: 28, h: 17, builtin: true },
  { name: "Extra Large Box (Standing Frame)", l: 102, w: 77, h: 120, builtin: true },
  { name: "Small Box (corners in)", l: 71, w: 71, h: 100, builtin: true },
  { name: "Krypton Box", l: 74, w: 44, h: 45, builtin: true },
  { name: "Rear Wheel Box", l: 30, w: 30, h: 8, builtin: true },
  { name: "Lats Box", l: 19, w: 20, h: 6, builtin: true },
  { name: "Shower Seat Box", l: 77, w: 43, h: 10, builtin: true },
  { name: "Padperch Box", l: 51, w: 23, h: 8, builtin: true },
  { name: "Small Lid", l: 71, w: 71, h: 40, builtin: true },
  { name: "Large Lid", l: 96, w: 70, h: 42, builtin: true },
];

const seeded = (): BoxCatalogItem[] =>
  SEED.map((s, i) => ({ ...s, id: `seed-box-${i}` }));

function loadUser(): BoxCatalogItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveUser(items: BoxCatalogItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

export function loadBoxCatalog(): BoxCatalogItem[] {
  const user = loadUser();
  const userById = new Map(user.map((u) => [u.id, u]));
  const merged: BoxCatalogItem[] = [];
  for (const s of seeded()) {
    merged.push(userById.get(s.id) ?? s);
    userById.delete(s.id);
  }
  for (const u of userById.values()) merged.push(u);
  return merged;
}

export function addBoxCatalogItem(
  item: Omit<BoxCatalogItem, "id" | "builtin">,
): BoxCatalogItem {
  const user = loadUser();
  const next: BoxCatalogItem = {
    ...item,
    id: `user-box-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  };
  user.push(next);
  saveUser(user);
  return next;
}

export function updateBoxCatalogItem(
  id: string,
  patch: Partial<Omit<BoxCatalogItem, "id">>,
): void {
  const user = loadUser();
  const idx = user.findIndex((u) => u.id === id);
  if (idx >= 0) {
    user[idx] = { ...user[idx], ...patch };
    saveUser(user);
    return;
  }
  const seed = seeded().find((s) => s.id === id);
  if (seed) {
    user.push({ ...seed, ...patch, builtin: true });
    saveUser(user);
  }
}

export function deleteBoxCatalogItem(id: string): boolean {
  const user = loadUser();
  const filtered = user.filter((u) => u.id !== id || u.builtin);
  if (filtered.length === user.length) return false;
  saveUser(filtered);
  return true;
}

export function resetBoxCatalogItem(id: string): void {
  const user = loadUser().filter((u) => u.id !== id);
  saveUser(user);
}