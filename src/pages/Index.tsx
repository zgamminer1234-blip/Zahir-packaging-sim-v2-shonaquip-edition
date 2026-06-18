import { useEffect, useMemo, useState } from "react";
import { PackingViewport } from "@/components/PackingViewport";
import { ColorLegend } from "@/components/ColorLegend";
import shonaquipLogo from "@/assets/shonaquip-logo.png";
import { pack, type PackInput, type PackResult, type ItemType } from "@/lib/packing";
import { packMixed } from "@/lib/packMixed";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import {
  addPreset,
  deletePreset,
  loadPresets,
  type Preset,
} from "@/lib/presets";
import { suggestBoxes, type BoxSuggestion } from "@/lib/suggestBox";
import { suggestFlyerBag } from "@/lib/flyerBag";
import {
  addCatalogItem,
  deleteCatalogItem,
  loadCatalog,
  resetCatalogItem,
  updateCatalogItem,
  type CatalogItem,
} from "@/lib/catalog";
import {
  addBoxCatalogItem,
  deleteBoxCatalogItem,
  loadBoxCatalog,
  resetBoxCatalogItem,
  updateBoxCatalogItem,
  type BoxCatalogItem,
} from "@/lib/boxCatalog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface ItemRow {
  id: string;
  name: string;
  l: string; w: string; h: string;
  qty: string;
  weight: string;
}

interface Form {
  items: ItemRow[];
  boxL: string; boxW: string; boxH: string;
  maxBoxWeight: string;
}

const MAX_ITEM_TYPES = 10;

const newRow = (overrides: Partial<ItemRow> = {}): ItemRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: "",
  l: "", w: "", h: "",
  qty: "",
  weight: "",
  ...overrides,
});

const DEFAULTS: Form = {
  items: [
    newRow({ name: "Item A", l: "10", w: "8", h: "5", qty: "300" }),
    newRow({ name: "Item B", l: "6", w: "6", h: "6", qty: "100" }),
  ],
  boxL: "40", boxW: "30", boxH: "20",
  maxBoxWeight: "",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-2 font-mono">
        {label}
      </label>
      {children}
    </div>
  );
}

function NumInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode="decimal"
      className="w-full px-3 py-2 bg-background border border-border rounded text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition"
    />
  );
}

function TextInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2 bg-background border border-border rounded text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition"
    />
  );
}

function Stat({ label, value, accent = false, sub }: { label: string; value: string; accent?: boolean; sub?: string }) {
  return (
    <div className="p-4 bg-card border border-border rounded">
      <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-2 font-mono">{label}</div>
      <div className={`text-2xl font-semibold tabular-nums font-mono ${accent ? "text-primary" : "text-foreground"}`}>
        {value}
      </div>
      {sub && (
        <div className="text-[10px] font-mono text-muted-foreground mt-1 truncate" title={sub}>
          {sub}
        </div>
      )}
    </div>
  );
}

function CatalogPicker({
  catalog,
  onPick,
}: {
  catalog: CatalogItem[];
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-full px-2 py-1.5 bg-background border border-border rounded text-xs font-mono text-left text-muted-foreground hover:text-foreground hover:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary transition"
        >
          🔍 Search catalog ({catalog.length})…
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[320px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search by name…" className="font-mono text-xs" />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup>
              {catalog.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${c.name} ${c.l} ${c.w} ${c.h}`}
                  onSelect={() => {
                    onPick(c.id);
                    setOpen(false);
                  }}
                  className="font-mono text-xs"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="truncate">{c.name}</span>
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {c.displayDims ?? `${c.l} × ${c.w} × ${c.h}`}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const Index = () => {
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [result, setResult] = useState<PackResult | null>(null);
  const [showUnused, setShowUnused] = useState(false);
  const [running, setRunning] = useState(false);
  const [activeBox, setActiveBox] = useState(0);
  const [centerItems, setCenterItems] = useState(false);
  const [selectedBoxName, setSelectedBoxName] = useState<string>("");
  const [mixedBoxes, setMixedBoxes] = useState(false);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [suggestions, setSuggestions] = useState<BoxSuggestion[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [newCat, setNewCat] = useState({ name: "", l: "", w: "", h: "" });
  const [boxCatalog, setBoxCatalog] = useState<BoxCatalogItem[]>([]);
  const [boxCatalogOpen, setBoxCatalogOpen] = useState(false);
  const [newBox, setNewBox] = useState({ name: "", l: "", w: "", h: "" });
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    return (localStorage.getItem("dpe-theme") as "dark" | "light") || "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    if (theme === "light") root.classList.add("light");
    localStorage.setItem("dpe-theme", theme);
  }, [theme]);

  useEffect(() => {
    setPresets(loadPresets());
    setCatalog(loadCatalog());
    setBoxCatalog(loadBoxCatalog());
  }, []);

  const update = (k: "boxL" | "boxW" | "boxH" | "maxBoxWeight", v: string) => {
    if (k === "boxL" || k === "boxW" || k === "boxH") setSelectedBoxName("");
    setForm((f) => ({ ...f, [k]: v }));
  };

  const updateItem = (id: string, patch: Partial<ItemRow>) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));

  const applyCatalogToRow = (rowId: string, catalogId: string) => {
    const c = catalog.find((x) => x.id === catalogId);
    if (!c) return;
    updateItem(rowId, {
      name: c.name,
      l: String(c.l),
      w: String(c.w),
      h: String(c.h),
    });
  };

  const handleAddCatalog = () => {
    const name = newCat.name.trim();
    const l = parseFloat(newCat.l);
    const w = parseFloat(newCat.w);
    const h = parseFloat(newCat.h);
    if (!name) {
      toast({ title: "Name required", description: "Give the part a name.", variant: "destructive" });
      return;
    }
    if (!(l > 0 && w > 0 && h > 0)) {
      toast({ title: "Invalid dimensions", description: "L, W, H must all be greater than zero.", variant: "destructive" });
      return;
    }
    addCatalogItem({ name, l, w, h });
    setCatalog(loadCatalog());
    setNewCat({ name: "", l: "", w: "", h: "" });
    toast({ title: "Added to catalog", description: `"${name}" is now available.` });
  };

  const handleEditCatalog = (id: string, patch: Partial<CatalogItem>) => {
    updateCatalogItem(id, patch);
    setCatalog(loadCatalog());
  };

  const handleDeleteCatalog = (id: string) => {
    const item = catalog.find((c) => c.id === id);
    if (!item) return;
    if (item.builtin) {
      resetCatalogItem(id);
      setCatalog(loadCatalog());
      toast({ title: "Reset to default", description: `"${item.name}" restored to its built-in dimensions.` });
    } else {
      deleteCatalogItem(id);
      setCatalog(loadCatalog());
    }
  };

  const applyStockBoxToForm = (id: string) => {
    const b = boxCatalog.find((x) => x.id === id);
    if (!b) return;
    setForm((f) => ({
      ...f,
      boxL: String(b.l),
      boxW: String(b.w),
      boxH: String(b.h),
    }));
    setSelectedBoxName(b.name);
    toast({ title: "Stock box selected", description: `${b.name} · ${b.l}×${b.w}×${b.h}` });
  };

  const handleAddBox = () => {
    const name = newBox.name.trim();
    const l = parseFloat(newBox.l);
    const w = parseFloat(newBox.w);
    const h = parseFloat(newBox.h);
    if (!name) {
      toast({ title: "Name required", description: "Give the box a name.", variant: "destructive" });
      return;
    }
    if (!(l > 0 && w > 0 && h > 0)) {
      toast({ title: "Invalid dimensions", description: "L, W, H must all be greater than zero.", variant: "destructive" });
      return;
    }
    addBoxCatalogItem({ name, l, w, h });
    setBoxCatalog(loadBoxCatalog());
    setNewBox({ name: "", l: "", w: "", h: "" });
    toast({ title: "Box added", description: `"${name}" is now in stock.` });
  };

  const handleEditBox = (id: string, patch: Partial<BoxCatalogItem>) => {
    updateBoxCatalogItem(id, patch);
    setBoxCatalog(loadBoxCatalog());
  };

  const handleDeleteBox = (id: string) => {
    const b = boxCatalog.find((x) => x.id === id);
    if (!b) return;
    if (b.builtin) {
      resetBoxCatalogItem(id);
      setBoxCatalog(loadBoxCatalog());
      toast({ title: "Reset to default", description: `"${b.name}" restored to original dimensions.` });
    } else {
      deleteBoxCatalogItem(id);
      setBoxCatalog(loadBoxCatalog());
    }
  };

  const addItemRow = () =>
    setForm((f) =>
      f.items.length >= MAX_ITEM_TYPES
        ? f
        : { ...f, items: [...f.items, newRow()] },
    );

  const removeItemRow = (id: string) =>
    setForm((f) => ({
      ...f,
      items: f.items.length === 1 ? f.items : f.items.filter((it) => it.id !== id),
    }));

  const parsedBox = useMemo(() => ({
    l: parseFloat(form.boxL) || 0,
    w: parseFloat(form.boxW) || 0,
    h: parseFloat(form.boxH) || 0,
  }), [form.boxL, form.boxW, form.boxH]);

  const parsedItems: ItemType[] = useMemo(
    () =>
      form.items
        .map((it, i) => ({
          name: it.name.trim() || `Item ${i + 1}`,
          dim: {
            l: parseFloat(it.l) || 0,
            w: parseFloat(it.w) || 0,
            h: parseFloat(it.h) || 0,
          },
          quantity: Math.max(0, Math.floor(parseFloat(it.qty) || 0)),
          weight: parseFloat(it.weight) || 0,
        })),
    [form.items],
  );

  const flyerBagSuggestion = useMemo(
    () => suggestFlyerBag(parsedItems),
    [parsedItems],
  );

  const runPack = () => {
    const valid = parsedItems.filter(
      (it) => it.dim.l > 0 && it.dim.w > 0 && it.dim.h > 0 && it.quantity > 0,
    );
    if (valid.length === 0) {
      toast({ title: "No items to pack", description: "Add at least one item with valid dimensions and quantity.", variant: "destructive" });
      return;
    }

    // Mixed-box mode: pick the smallest stock box that best fits each batch
    // of remaining items, so big items use big boxes and small items use
    // small boxes instead of forcing everything into one size.
    if (mixedBoxes) {
      if (boxCatalog.length === 0) {
        toast({
          title: "No stock boxes",
          description: "Add boxes to your stock catalog to use mixed sizes.",
          variant: "destructive",
        });
        return;
      }
      setRunning(true);
      setTimeout(() => {
        const r = packMixed(
          valid,
          boxCatalog.map((b) => ({ name: b.name, dim: { l: b.l, w: b.w, h: b.h } })),
          parseFloat(form.maxBoxWeight) || 0,
        );
        setResult(r);
        setActiveBox(0);
        setRunning(false);
        setSelectedBoxName("Mixed sizes");
        if (r.boxesNeeded === 0) {
          toast({
            title: "No items could be packed",
            description: "None of your stock boxes can fit the items.",
            variant: "destructive",
          });
        } else {
          const uniq = new Set(r.boxes.map((b) => b.boxName));
          toast({
            title: "Mixed packing complete",
            description: `${r.boxesNeeded} box${r.boxesNeeded === 1 ? "" : "es"} across ${uniq.size} size${uniq.size === 1 ? "" : "s"}.`,
          });
        }
      }, 30);
      return;
    }

    // Auto-pick a box when the user hasn't entered one. We seed with the
    // bounding box of the largest item so the suggester has something to
    // scale from, then take the best ranked suggestion (stock first).
    let boxToUse = parsedBox;
    let autoPicked: BoxSuggestion | null = null;
    if ([parsedBox.l, parsedBox.w, parsedBox.h].some((v) => v <= 0)) {
      const maxDim = Math.max(
        ...valid.map((it) => Math.max(it.dim.l, it.dim.w, it.dim.h)),
      );
      const seed = { l: maxDim * 3, w: maxDim * 3, h: maxDim * 3 };
      const sugg = suggestBoxes(
        valid,
        seed,
        parseFloat(form.maxBoxWeight) || 0,
        boxCatalog.map((b) => ({ name: b.name, dim: { l: b.l, w: b.w, h: b.h } })),
      );
      if (sugg.length > 0) {
        autoPicked = sugg[0];
        boxToUse = autoPicked.box;
        setForm((f) => ({
          ...f,
          boxL: String(boxToUse.l),
          boxW: String(boxToUse.w),
          boxH: String(boxToUse.h),
        }));
        setSelectedBoxName(autoPicked.label);
      } else {
        toast({
          title: "Could not auto-pick a box",
          description: "Enter box dimensions manually.",
          variant: "destructive",
        });
        return;
      }
    }

    const input: PackInput = {
      items: valid,
      box: boxToUse,
      maxBoxWeight: parseFloat(form.maxBoxWeight) || 0,
    };

    setRunning(true);
    setTimeout(() => {
      const r = pack(input);
      setResult(r);
      setActiveBox(0);
      setRunning(false);
      if (autoPicked) {
        toast({
          title: "Box auto-selected",
          description: `${autoPicked.label} · ${boxToUse.l}×${boxToUse.w}×${boxToUse.h}`,
        });
      }
      if (r.itemsPerBox === 0) {
        toast({ title: "Items do not fit", description: "No orientation of any item fits inside the box.", variant: "destructive" });
      }
    }, 30);
  };

  const exportJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify({
      input: form,
      box: parsedBox,
      result,
    }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "packing-plan.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSavePreset = () => {
    const name = presetName.trim();
    if (!name) {
      toast({ title: "Name required", description: "Give this configuration a name to save it.", variant: "destructive" });
      return;
    }
    if ([parsedBox.l, parsedBox.w, parsedBox.h].some((v) => v <= 0)) {
      toast({ title: "Invalid dimensions", description: "All dimensions must be greater than zero.", variant: "destructive" });
      return;
    }
    const valid = parsedItems.filter(
      (it) => it.dim.l > 0 && it.dim.w > 0 && it.dim.h > 0 && it.quantity > 0,
    );
    if (valid.length === 0) {
      toast({ title: "No items", description: "Add at least one valid item before saving.", variant: "destructive" });
      return;
    }
    addPreset({
      name,
      items: valid,
      box: parsedBox,
      maxBoxWeight: parseFloat(form.maxBoxWeight) || 0,
    });
    setPresets(loadPresets());
    setPresetName("");
    toast({ title: "Preset saved", description: `"${name}" is now in your library.` });
  };

  const handleLoadPreset = (p: Preset) => {
    // Support both legacy single-item presets and new multi-item presets.
    const items: ItemRow[] = p.items && p.items.length > 0
      ? p.items.map((it, i) => newRow({
          name: it.name ?? `Item ${i + 1}`,
          l: String(it.dim.l),
          w: String(it.dim.w),
          h: String(it.dim.h),
          qty: String(it.quantity ?? 0),
          weight: it.weight ? String(it.weight) : "",
        }))
      : p.item
        ? [newRow({
            name: "Item 1",
            l: String(p.item.l),
            w: String(p.item.w),
            h: String(p.item.h),
            qty: String(p.quantity ?? 0),
            weight: p.itemWeight ? String(p.itemWeight) : "",
          })]
        : [newRow()];
    setForm({
      items,
      boxL: String(p.box.l),
      boxW: String(p.box.w),
      boxH: String(p.box.h),
      maxBoxWeight: p.maxBoxWeight ? String(p.maxBoxWeight) : "",
    });
    setSuggestions(null);
    toast({ title: "Preset loaded", description: `"${p.name}" applied. Click Run Simulation.` });
  };

  const handleDeletePreset = (id: string) => {
    deletePreset(id);
    setPresets(loadPresets());
  };

  const handleSuggest = () => {
    if ([parsedBox.l, parsedBox.w, parsedBox.h].some((v) => v <= 0)) {
      toast({ title: "Invalid dimensions", description: "Set valid item and box dimensions first.", variant: "destructive" });
      return;
    }
    const valid = parsedItems.filter(
      (it) => it.dim.l > 0 && it.dim.w > 0 && it.dim.h > 0 && it.quantity > 0,
    );
    if (valid.length === 0) {
      toast({ title: "No items", description: "Add at least one valid item first.", variant: "destructive" });
      return;
    }
    setSuggesting(true);
    setTimeout(() => {
      const s = suggestBoxes(
        valid,
        parsedBox,
        parseFloat(form.maxBoxWeight) || 0,
        boxCatalog.map((b) => ({ name: b.name, dim: { l: b.l, w: b.w, h: b.h } })),
      );
      setSuggestions(s);
      setSuggesting(false);
      if (s.length === 0) {
        toast({ title: "No better box found", description: "Your current box looks optimal." });
      }
    }, 30);
  };

  const applySuggestion = (s: BoxSuggestion) => {
    setForm((f) => ({
      ...f,
      boxL: String(s.box.l),
      boxW: String(s.box.w),
      boxH: String(s.box.h),
    }));
    setSelectedBoxName(s.label);
    setSuggestions(null);
    toast({ title: "Box applied", description: "Click Run Simulation to repack." });
  };

  const utilizationPct = result ? (result.utilization * 100).toFixed(1) : "—";
  const efficiencyGrade = result
    ? result.utilization >= 0.9 ? "A+"
    : result.utilization >= 0.8 ? "A"
    : result.utilization >= 0.7 ? "B"
    : result.utilization >= 0.55 ? "C"
    : "D"
    : "—";

  const visualBoxes = result?.boxes ?? [];
  const safeActive = Math.min(activeBox, Math.max(0, visualBoxes.length - 1));
  const currentBox = visualBoxes[safeActive];
  const visualCapped = result ? visualBoxes.length < result.boxesNeeded : false;
  const currentBoxDim = currentBox?.boxDim ?? parsedBox;

  // Optionally re-center placements within the box for visualization only.
  const displayedPlacements = useMemo(() => {
    if (!currentBox || currentBox.placements.length === 0) return [];
    if (!centerItems) return currentBox.placements;
    const ps = currentBox.placements;
    const minX = Math.min(...ps.map((p) => p.x));
    const maxX = Math.max(...ps.map((p) => p.x + p.l));
    const minY = Math.min(...ps.map((p) => p.y));
    const maxY = Math.max(...ps.map((p) => p.y + p.h));
    const minZ = Math.min(...ps.map((p) => p.z));
    const maxZ = Math.max(...ps.map((p) => p.z + p.w));
    const dx = (currentBoxDim.l - (maxX - minX)) / 2 - minX;
    const dy = (currentBoxDim.h - (maxY - minY)) / 2 - minY;
    const dz = (currentBoxDim.w - (maxZ - minZ)) / 2 - minZ;
    return ps.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz }));
  }, [currentBox, centerItems, currentBoxDim]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Left input panel */}
      <aside className="w-full lg:w-[380px] border-b lg:border-b-0 lg:border-r border-border bg-card p-6 flex flex-col">
        <header className="flex items-center gap-2 mb-8">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            aria-label="Toggle theme"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="w-3 h-3 rounded-full bg-primary hover:scale-125 transition-transform focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-card"
          />
          <h1 className="text-sm font-semibold tracking-[0.18em] uppercase font-mono">Dispatch Packaging Engine</h1>
        </header>

        <div className="space-y-5 flex-1 overflow-y-auto pr-1">
          <Field label={`Items (${form.items.length}/${MAX_ITEM_TYPES})`}>
            <div className="space-y-3">
              {form.items.map((it, i) => (
                <div
                  key={it.id}
                  className="p-3 bg-background border border-border rounded space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-primary tabular-nums">
                      #{i + 1}
                    </span>
                    <TextInput
                      value={it.name}
                      onChange={(v) => updateItem(it.id, { name: v })}
                      placeholder={`Item ${i + 1} name`}
                    />
                    <button
                      onClick={() => removeItemRow(it.id)}
                      disabled={form.items.length === 1}
                      title="Remove item"
                      className="text-[11px] font-mono text-muted-foreground hover:text-destructive disabled:opacity-30 disabled:hover:text-muted-foreground px-1.5"
                    >
                      ✕
                    </button>
                  </div>
                  <CatalogPicker
                    catalog={catalog}
                    onPick={(cid) => applyCatalogToRow(it.id, cid)}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <NumInput value={it.l} onChange={(v) => updateItem(it.id, { l: v })} placeholder="L" />
                    <NumInput value={it.w} onChange={(v) => updateItem(it.id, { w: v })} placeholder="W" />
                    <NumInput value={it.h} onChange={(v) => updateItem(it.id, { h: v })} placeholder="H" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumInput value={it.qty} onChange={(v) => updateItem(it.id, { qty: v })} placeholder="Qty" />
                    <NumInput value={it.weight} onChange={(v) => updateItem(it.id, { weight: v })} placeholder="kg (opt)" />
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={addItemRow}
                  disabled={form.items.length >= MAX_ITEM_TYPES}
                  variant="secondary"
                  className="font-mono uppercase tracking-[0.15em] text-[10px] h-9 rounded"
                >
                  + Add Item
                </Button>
                <Button
                  onClick={() => setCatalogOpen(true)}
                  variant="secondary"
                  className="font-mono uppercase tracking-[0.15em] text-[10px] h-9 rounded"
                >
                  Manage Catalog
                </Button>
              </div>
            </div>
          </Field>

          <Field label="Box L × W × H">
            <div className="space-y-2">
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) applyStockBoxToForm(e.target.value);
                  e.target.value = "";
                }}
                className="w-full px-2 py-1.5 bg-background border border-border rounded text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition"
              >
                <option value="">— Pick stock box —</option>
                {boxCatalog.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} · {b.l}×{b.w}×{b.h}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <NumInput value={form.boxL} onChange={(v) => update("boxL", v)} placeholder="L" />
                <NumInput value={form.boxW} onChange={(v) => update("boxW", v)} placeholder="W" />
                <NumInput value={form.boxH} onChange={(v) => update("boxH", v)} placeholder="H" />
              </div>
              <Button
                onClick={() => setBoxCatalogOpen(true)}
                variant="secondary"
                className="w-full font-mono uppercase tracking-[0.15em] text-[10px] h-9 rounded"
              >
                Manage Stock Boxes
              </Button>
            </div>
          </Field>

          <Field label="Max box kg (opt)">
            <NumInput value={form.maxBoxWeight} onChange={(v) => update("maxBoxWeight", v)} placeholder="25" />
          </Field>

          <label className="flex items-center gap-2 text-xs font-mono text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showUnused}
              onChange={(e) => setShowUnused(e.target.checked)}
              className="accent-primary"
            />
            Show unused spaces
          </label>

          <label className="flex items-center gap-2 text-xs font-mono text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={mixedBoxes}
              onChange={(e) => setMixedBoxes(e.target.checked)}
              className="accent-primary"
            />
            Mix box sizes (use smallest stock box per item)
          </label>
        </div>

        <div className="space-y-2 mt-6">
          <Button
            onClick={runPack}
            disabled={running}
            className="w-full font-mono uppercase tracking-[0.15em] text-xs h-11 rounded"
          >
            {running ? "Computing…" : "Run Simulation"}
          </Button>
          <Button
            onClick={() => setCenterItems((c) => !c)}
            disabled={!result}
            variant={centerItems ? "default" : "secondary"}
            className="w-full font-mono uppercase tracking-[0.15em] text-xs h-10 rounded"
          >
            {centerItems ? "Centered ✓" : "Center Items"}
          </Button>
          <Button
            onClick={exportJson}
            disabled={!result}
            variant="secondary"
            className="w-full font-mono uppercase tracking-[0.15em] text-xs h-10 rounded"
          >
            Export Plan (JSON)
          </Button>
        </div>

        {/* Saved presets */}
        <div className="mt-6 pt-6 border-t border-border">
          <div className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-3 font-mono">
            Saved Configurations
          </div>
          <div className="flex gap-2 mb-3">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g. Small parts SKU-A"
              className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition"
            />
            <Button
              onClick={handleSavePreset}
              variant="secondary"
              className="font-mono uppercase tracking-[0.15em] text-[10px] h-10 rounded px-3"
            >
              Save
            </Button>
          </div>
          {presets.length === 0 ? (
            <div className="text-[11px] font-mono text-muted-foreground italic">
              No saved configs yet.
            </div>
          ) : (
            <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {presets.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-2 p-2 bg-background border border-border rounded hover:border-primary/50 transition group"
                >
                  <button
                    onClick={() => handleLoadPreset(p)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="text-xs font-mono text-foreground truncate">
                      {p.name}
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground truncate">
                      {p.items && p.items.length > 0
                        ? `${p.items.length} type${p.items.length === 1 ? "" : "s"} · qty ${p.items.reduce((s, it) => s + (it.quantity || 0), 0)}`
                        : p.item
                          ? `item ${p.item.l}×${p.item.w}×${p.item.h} · qty ${p.quantity ?? 0}`
                          : "—"}
                      {" · box "}{p.box.l}×{p.box.w}×{p.box.h}
                    </div>
                  </button>
                  <button
                    onClick={() => handleDeletePreset(p.id)}
                    className="text-[10px] font-mono text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition px-1.5"
                    title="Delete"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Right viewport + results */}
      <main className="flex-1 p-6 flex flex-col gap-6 min-w-0">
        <div className="flex items-center justify-between gap-4 -mb-2">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground font-mono">
              System
            </div>
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight font-mono truncate">
              Dispatch Packaging Engine
            </h2>
          </div>
          <img
            src={shonaquipLogo}
            alt="Shonaquip Social Enterprise"
            className="h-10 sm:h-12 w-auto shrink-0 object-contain"
          />
        </div>

        <div className="relative flex-1 min-h-[420px] rounded-lg bg-card border border-border overflow-hidden">
          {/* Grid overlay */}
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "linear-gradient(hsl(var(--primary) / 0.05) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary) / 0.05) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          <div className="absolute top-3 left-4 z-10 text-[10px] uppercase tracking-[0.18em] text-muted-foreground font-mono">
            Viewport · {currentBoxDim.l} × {currentBoxDim.w} × {currentBoxDim.h}
            {currentBox?.boxName ? ` · ${currentBox.boxName}` : ""} · Drag to orbit
          </div>
          <div className="absolute top-3 right-4 z-10 text-[10px] uppercase tracking-[0.18em] text-primary font-mono">
            {result
              ? `Box ${safeActive + 1}/${result.boxesNeeded} · ${currentBox?.placements.length ?? 0} items`
              : "Idle"}
          </div>

          {result && currentBox && currentBox.placements.length > 0 ? (
            <>
              <PackingViewport
                box={currentBoxDim}
                placements={displayedPlacements}
                unusedSpaces={currentBox.unusedSpaces}
                showUnused={showUnused}
              />
              <ColorLegend placements={displayedPlacements} />
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-center">
              <div>
                <div className="text-muted-foreground font-mono text-xs uppercase tracking-[0.18em] mb-2">
                  Awaiting input
                </div>
                <div className="text-2xl font-semibold tracking-tight">
                  {result ? "No items could be placed" : "Run a simulation to visualize packing"}
                </div>
              </div>
            </div>
          )}
        </div>

        {result && result.boxesNeeded > 1 && (
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant="secondary"
              className="font-mono text-xs uppercase tracking-[0.15em] h-9 rounded"
              onClick={() => setActiveBox((i) => Math.max(0, i - 1))}
              disabled={safeActive === 0}
            >
              ← Prev
            </Button>
            <div className="flex gap-1.5 flex-wrap items-center">
              {visualBoxes.map((b, i) => (
                <button
                  key={i}
                  onClick={() => setActiveBox(i)}
                  className={`px-2.5 h-8 rounded border font-mono text-[11px] tabular-nums transition ${
                    i === safeActive
                      ? "border-primary text-primary bg-primary/10"
                      : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }`}
                  title={`${b.placements.length} items`}
                >
                  {i + 1}
                </button>
              ))}
              {visualCapped && (
                <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground ml-2">
                  +{result.boxesNeeded - visualBoxes.length} more (not rendered)
                </span>
              )}
            </div>
            <Button
              variant="secondary"
              className="font-mono text-xs uppercase tracking-[0.15em] h-9 rounded"
              onClick={() => setActiveBox((i) => Math.min(visualBoxes.length - 1, i + 1))}
              disabled={safeActive >= visualBoxes.length - 1}
            >
              Next →
            </Button>
          </div>
        )}

        {flyerBagSuggestion && (
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-4 flex items-start gap-3">
            <div className="text-xl leading-none">✉️</div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] uppercase tracking-[0.18em] text-primary font-mono mb-1">
                Flyer Bag Suggestion
              </div>
              <div className="text-sm font-mono text-foreground">
                Rather use a <span className="font-semibold">flyer bag</span>.
              </div>
              <div className="text-xs font-mono text-muted-foreground mt-1">
                {flyerBagSuggestion.reason}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Items / Box" value={result ? String(result.itemsPerBox) : "—"} accent />
          <Stat
            label="Boxes Needed"
            value={result ? String(result.boxesNeeded) : "—"}
            accent
            sub={result ? (selectedBoxName || "Custom box") : undefined}
          />
          <Stat label="Utilization" value={result ? `${utilizationPct}%` : "—"} />
          <Stat label="Efficiency" value={efficiencyGrade} />
        </div>

        {result && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3 bg-card border border-border rounded">
              <div className="text-muted-foreground uppercase tracking-wider text-[10px] mb-1">Item Volume</div>
              <div className="tabular-nums">{result.itemVolume.toFixed(2)}</div>
            </div>
            <div className="p-3 bg-card border border-border rounded">
              <div className="text-muted-foreground uppercase tracking-wider text-[10px] mb-1">Box Volume</div>
              <div className="tabular-nums">{result.boxVolume.toFixed(2)}</div>
            </div>
            <div className="p-3 bg-card border border-border rounded">
              <div className="text-muted-foreground uppercase tracking-wider text-[10px] mb-1">Total Items</div>
              <div className="tabular-nums">{result.totalQuantity}</div>
            </div>
            <div className="p-3 bg-card border border-border rounded">
              <div className="text-muted-foreground uppercase tracking-wider text-[10px] mb-1">Weight Limited</div>
              <div className={`tabular-nums ${result.weightLimited ? "text-[hsl(var(--warning))]" : ""}`}>
                {result.weightLimited ? "Yes" : "No"}
              </div>
            </div>
          </div>
        )}

        {result && result.perType.length > 0 && (
          <div className="rounded-lg bg-card border border-border p-4">
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground font-mono mb-3">
              Per-Item Breakdown
            </div>
            <ul className="space-y-1.5">
              {result.perType.map((t, i) => {
                const short = t.placed < t.requested;
                return (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-3 text-xs font-mono p-2 bg-background border border-border rounded"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-sm"
                        style={{ background: `hsl(${(i * 137.508) % 360}, 70%, 55%)` }}
                      />
                      <span className="truncate">{t.name}</span>
                    </div>
                    <div className={`tabular-nums whitespace-nowrap ${short ? "text-[hsl(var(--warning))]" : "text-muted-foreground"}`}>
                      {t.placed} / {t.requested} placed
                      {short && " · short"}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Better-box suggestions */}
        {result && (
          <div className="rounded-lg bg-card border border-border p-4">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground font-mono">
                  Box Recommendations
                </div>
                <div className="text-sm text-foreground font-mono">
                  Compare alternative box sizes against your current one
                </div>
              </div>
              <Button
                onClick={handleSuggest}
                disabled={suggesting}
                variant="secondary"
                className="font-mono uppercase tracking-[0.15em] text-xs h-9 rounded"
              >
                {suggesting ? "Searching…" : "Suggest Better Box"}
              </Button>
            </div>
            {suggestions === null ? (
              <div className="text-[11px] font-mono text-muted-foreground italic">
                Click "Suggest Better Box" to scan alternative dimensions.
              </div>
            ) : suggestions.length === 0 ? (
              <div className="text-[11px] font-mono text-muted-foreground italic">
                Your current box appears optimal — no better alternatives found.
              </div>
            ) : (
              <ul className="space-y-2">
                {suggestions.map((s, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 p-3 bg-background border border-border rounded hover:border-primary/50 transition flex-wrap"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-mono text-foreground tabular-nums">
                        {s.box.l.toFixed(2)} × {s.box.w.toFixed(2)} × {s.box.h.toFixed(2)}
                        <span className="text-muted-foreground ml-2">({s.label})</span>
                        {s.inStock && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-[0.12em] bg-primary/15 text-primary border border-primary/30">
                            In stock
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-primary mt-0.5">
                        {s.reason}
                      </div>
                    </div>
                    <div className="text-[10px] font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                      {s.itemsPerBox}/box · {s.boxesNeeded} boxes · {(s.utilization * 100).toFixed(1)}%
                    </div>
                    <Button
                      onClick={() => applySuggestion(s)}
                      variant="secondary"
                      className="font-mono uppercase tracking-[0.15em] text-[10px] h-8 rounded"
                    >
                      Apply
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </main>

      <Dialog open={catalogOpen} onOpenChange={setCatalogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-mono uppercase tracking-[0.15em] text-sm">
              Item Catalog
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              Edit dimensions, add new parts, or reset built-ins.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-12 gap-2 items-end pb-3 border-b border-border">
            <div className="col-span-5">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">
                Name
              </label>
              <TextInput
                value={newCat.name}
                onChange={(v) => setNewCat((s) => ({ ...s, name: v }))}
                placeholder="New part name"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">L (cm)</label>
              <NumInput value={newCat.l} onChange={(v) => setNewCat((s) => ({ ...s, l: v }))} placeholder="L" />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">W (cm)</label>
              <NumInput value={newCat.w} onChange={(v) => setNewCat((s) => ({ ...s, w: v }))} placeholder="W" />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">H (cm)</label>
              <NumInput value={newCat.h} onChange={(v) => setNewCat((s) => ({ ...s, h: v }))} placeholder="H" />
            </div>
            <div className="col-span-1">
              <Button
                onClick={handleAddCatalog}
                className="w-full font-mono uppercase tracking-[0.15em] text-[10px] h-10 rounded px-2"
              >
                Add
              </Button>
            </div>
          </div>

          <div className="overflow-y-auto pr-1 flex-1">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted-foreground sticky top-0 bg-background">
                <tr className="text-left">
                  <th className="py-2 pr-2 font-medium">Name</th>
                  <th className="py-2 px-1 font-medium w-16">L</th>
                  <th className="py-2 px-1 font-medium w-16">W</th>
                  <th className="py-2 px-1 font-medium w-16">H</th>
                  <th className="py-2 pl-2 font-medium w-16 text-right">·</th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="py-1.5 pr-2">
                      <input
                        value={c.name}
                        onChange={(e) => handleEditCatalog(c.id, { name: e.target.value })}
                        className="w-full px-2 py-1 bg-background border border-transparent hover:border-border rounded text-foreground focus:outline-none focus:border-primary"
                      />
                      {c.builtin && (
                        <span className="ml-1 text-[9px] text-primary">●</span>
                      )}
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={c.l}
                        onChange={(e) => handleEditCatalog(c.id, { l: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={c.w}
                        onChange={(e) => handleEditCatalog(c.id, { w: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={c.h}
                        onChange={(e) => handleEditCatalog(c.id, { h: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <button
                        onClick={() => handleDeleteCatalog(c.id)}
                        className="text-[10px] text-muted-foreground hover:text-destructive px-1.5"
                        title={c.builtin ? "Reset to default" : "Delete"}
                      >
                        {c.builtin ? "↺" : "✕"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-[10px] font-mono text-muted-foreground pt-2 border-t border-border">
            <span className="text-primary">●</span> built-in · ↺ resets to default · ✕ deletes a custom entry
          </div>
        </DialogContent>
        <DialogTrigger asChild>
          <span className="hidden" />
        </DialogTrigger>
      </Dialog>

      <Dialog open={boxCatalogOpen} onOpenChange={setBoxCatalogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-mono uppercase tracking-[0.15em] text-sm">
              Stock Boxes
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              Boxes currently held in stock. Edit dimensions, add new sizes, or reset built-ins.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-12 gap-2 items-end pb-3 border-b border-border">
            <div className="col-span-5">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">
                Name
              </label>
              <TextInput
                value={newBox.name}
                onChange={(v) => setNewBox((s) => ({ ...s, name: v }))}
                placeholder="New box name"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">L (cm)</label>
              <NumInput value={newBox.l} onChange={(v) => setNewBox((s) => ({ ...s, l: v }))} placeholder="L" />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">W (cm)</label>
              <NumInput value={newBox.w} onChange={(v) => setNewBox((s) => ({ ...s, w: v }))} placeholder="W" />
            </div>
            <div className="col-span-2">
              <label className="block text-[10px] uppercase tracking-[0.12em] text-muted-foreground mb-1 font-mono">H (cm)</label>
              <NumInput value={newBox.h} onChange={(v) => setNewBox((s) => ({ ...s, h: v }))} placeholder="H" />
            </div>
            <div className="col-span-1">
              <Button
                onClick={handleAddBox}
                className="w-full font-mono uppercase tracking-[0.15em] text-[10px] h-10 rounded px-2"
              >
                Add
              </Button>
            </div>
          </div>

          <div className="overflow-y-auto pr-1 flex-1">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted-foreground sticky top-0 bg-background">
                <tr className="text-left">
                  <th className="py-2 pr-2 font-medium">Name</th>
                  <th className="py-2 px-1 font-medium w-16">L</th>
                  <th className="py-2 px-1 font-medium w-16">W</th>
                  <th className="py-2 px-1 font-medium w-16">H</th>
                  <th className="py-2 pl-2 font-medium w-16 text-right">·</th>
                </tr>
              </thead>
              <tbody>
                {boxCatalog.map((b) => (
                  <tr key={b.id} className="border-t border-border">
                    <td className="py-1.5 pr-2">
                      <input
                        value={b.name}
                        onChange={(e) => handleEditBox(b.id, { name: e.target.value })}
                        className="w-full px-2 py-1 bg-background border border-transparent hover:border-border rounded text-foreground focus:outline-none focus:border-primary"
                      />
                      {b.builtin && (
                        <span className="ml-1 text-[9px] text-primary">●</span>
                      )}
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={b.l}
                        onChange={(e) => handleEditBox(b.id, { l: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={b.w}
                        onChange={(e) => handleEditBox(b.id, { w: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 px-1">
                      <input
                        value={b.h}
                        onChange={(e) => handleEditBox(b.id, { h: parseFloat(e.target.value) || 0 })}
                        inputMode="decimal"
                        className="w-full px-1.5 py-1 bg-background border border-transparent hover:border-border rounded text-foreground tabular-nums focus:outline-none focus:border-primary"
                      />
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <button
                        onClick={() => handleDeleteBox(b.id)}
                        className="text-[10px] text-muted-foreground hover:text-destructive px-1.5"
                        title={b.builtin ? "Reset to default" : "Delete"}
                      >
                        {b.builtin ? "↺" : "✕"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-[10px] font-mono text-muted-foreground pt-2 border-t border-border">
            <span className="text-primary">●</span> built-in · ↺ resets to default · ✕ deletes a custom entry
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Index;
