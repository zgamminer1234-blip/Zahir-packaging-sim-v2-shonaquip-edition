import { colorFor } from "./PackingViewport";
import type { Placement } from "@/lib/packing";

interface Props {
  placements: Placement[];
}

export function ColorLegend({ placements }: Props) {
  const unique = new Map<number, string>();
  for (const p of placements) {
    const idx = p.typeIndex ?? 0;
    if (!unique.has(idx)) {
      unique.set(idx, p.typeName || `Item ${idx + 1}`);
    }
  }
  if (unique.size === 0) return null;

  const entries = Array.from(unique.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="absolute bottom-3 left-4 z-10 flex flex-wrap gap-2 max-w-[80%]">
      {entries.map(([idx, name]) => {
        const color = colorFor(idx + 1);
        return (
          <div
            key={idx}
            className="flex items-center gap-1.5 rounded border border-border bg-card/90 px-2 py-1 backdrop-blur-sm"
            title={name}
          >
            <span
              className="inline-block h-3 w-3 rounded-sm shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="text-[10px] font-mono text-foreground truncate max-w-[120px]">
              {name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
