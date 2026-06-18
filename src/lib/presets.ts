import type { Dim3, ItemType } from "./packing";

export interface Preset {
  id: string;
  name: string;
  // Legacy single-item fields (kept for backward compatibility with old saves)
  item?: Dim3;
  quantity?: number;
  itemWeight?: number;
  // New multi-item field
  items?: ItemType[];
  box: Dim3;
  maxBoxWeight?: number;
  createdAt: number;
}

const KEY = "packing-engine.presets.v1";

export function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function savePresets(presets: Preset[]) {
  localStorage.setItem(KEY, JSON.stringify(presets));
}

export function addPreset(p: Omit<Preset, "id" | "createdAt">): Preset {
  const presets = loadPresets();
  const preset: Preset = {
    ...p,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  presets.unshift(preset);
  savePresets(presets);
  return preset;
}

export function deletePreset(id: string) {
  savePresets(loadPresets().filter((p) => p.id !== id));
}
