import { Canvas } from "@react-three/fiber";
import { OrbitControls, GizmoHelper, GizmoViewcube } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Dim3, Placement, FreeSpace } from "@/lib/packing";

interface Props {
  box: Dim3;
  placements: Placement[];
  unusedSpaces: FreeSpace[];
  showUnused: boolean;
}

export function colorFor(i: number): string {
  // golden-angle hue; fixed S/L for cohesive engineering palette
  const hue = (i * 137.508) % 360;
  return `hsl(${hue}, 70%, 55%)`;
}

function BoxOutline({ box }: { box: Dim3 }) {
  const geom = useMemo(() => new THREE.BoxGeometry(box.l, box.h, box.w), [box]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geom), [geom]);
  return (
    <lineSegments
      geometry={edges}
      position={[box.l / 2, box.h / 2, box.w / 2]}
    >
      <lineBasicMaterial color="#22d3ee" />
    </lineSegments>
  );
}

function makeLabelTexture(
  text: string,
  bg: string,
  wPx: number,
  hPx: number,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  // Keep texture resolution sensible regardless of physical face size.
  const scale = 24;
  canvas.width = Math.max(64, Math.round(wPx * scale));
  canvas.height = Math.max(64, Math.round(hPx * scale));
  const ctx = canvas.getContext("2d")!;

  // Cardboard-like base
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle corrugation lines
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  const step = Math.max(6, canvas.height / 18);
  for (let y = 0; y < canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Border / tape edge
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = Math.max(2, canvas.width * 0.012);
  ctx.strokeRect(0, 0, canvas.width, canvas.height);

  // Label panel
  const padX = canvas.width * 0.1;
  const padY = canvas.height * 0.28;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(padX, padY, canvas.width - padX * 2, canvas.height - padY * 2);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padY, canvas.width - padX * 2, canvas.height - padY * 2);

  // Text
  const label = (text || "Product").trim();
  const maxTextW = canvas.width - padX * 2 - 12;
  let fontSize = Math.floor(canvas.height * 0.28);
  ctx.fillStyle = "#0a0e14";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  do {
    ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto`;
    if (ctx.measureText(label).width <= maxTextW) break;
    fontSize -= 1;
  } while (fontSize > 8);
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function Item({ p }: { p: Placement }) {
  const color = colorFor((p.typeIndex ?? 0) + 1);

  // Per-face textures: order is +X, -X, +Y, -Y, +Z, -Z (l, l, w, w, h... actually using BoxGeometry: right,left,top,bottom,front,back with sizes l,h,w)
  // Geometry args = [l (x), h (y), w (z)]; faces:
  // 0 +X size h×w, 1 -X size h×w, 2 +Y size l×w, 3 -Y size l×w, 4 +Z size l×h, 5 -Z size l×h
  const label = p.typeName || "Product";
  const materials = useMemo(() => {
    const faces: [number, number][] = [
      [p.w, p.h], // +X
      [p.w, p.h], // -X
      [p.l, p.w], // +Y (top)
      [p.l, p.w], // -Y (bottom)
      [p.l, p.h], // +Z
      [p.l, p.h], // -Z
    ];
    return faces.map(([fw, fh]) => {
      const tex = makeLabelTexture(label, color, fw, fh);
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.85,
        metalness: 0.02,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.l, p.w, p.h, label, color]);

  return (
    <group position={[p.x + p.l / 2, p.y + p.h / 2, p.z + p.w / 2]}>
      <mesh castShadow material={materials}>
        <boxGeometry args={[p.l, p.h, p.w]} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(p.l, p.h, p.w)]} />
        <lineBasicMaterial color="#0a0e14" transparent opacity={0.7} />
      </lineSegments>
    </group>
  );
}

function Unused({ s }: { s: FreeSpace }) {
  return (
    <mesh position={[s.x + s.l / 2, s.y + s.h / 2, s.z + s.w / 2]}>
      <boxGeometry args={[s.l, s.h, s.w]} />
      <meshBasicMaterial
        color="#22d3ee"
        transparent
        opacity={0.08}
        wireframe={false}
      />
    </mesh>
  );
}

export function PackingViewport({ box, placements, unusedSpaces, showUnused }: Props) {
  const maxDim = Math.max(box.l, box.w, box.h, 1);
  const camDist = maxDim * 2.2;

  return (
    <Canvas
      shadows
      camera={{ position: [camDist, camDist * 0.9, camDist], fov: 40 }}
      dpr={[1, 2]}
    >
      <color attach="background" args={["#0a0e14"]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[maxDim * 1.5, maxDim * 2, maxDim]}
        intensity={0.9}
      />
      <directionalLight position={[-maxDim, maxDim, -maxDim]} intensity={0.3} />

      {/* Grid floor */}
      <gridHelper
        args={[maxDim * 4, 20, "#22d3ee", "#1f2937"]}
        position={[box.l / 2, -0.001, box.w / 2]}
      />

      <BoxOutline box={box} />
      {placements.map((p) => (
        <Item key={p.index} p={p} />
      ))}
      {showUnused && unusedSpaces.map((s, i) => <Unused key={i} s={s} />)}

      <OrbitControls
        target={[box.l / 2, box.h / 2, box.w / 2]}
        enableDamping
      />
      <GizmoHelper alignment="bottom-right" margin={[60, 60]}>
        <GizmoViewcube
          color="#131820"
          strokeColor="#22d3ee"
          textColor="#e5e7eb"
          hoverColor="#22d3ee"
        />
      </GizmoHelper>
    </Canvas>
  );
}
