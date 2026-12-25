/**
 * 3D "Mula vs Sekarang" body for the check-in card.
 *
 * The models come from process_avatars.py. A shape key at 1.0 takes exactly
 * DEFAULT_MAX_LOSS cm off that zone. The figure then moves SHAPE_GAIN times the tape change
 * (Kimi, 25 Dec 2026: older clients must see it on a small screen). The cm on the labels are
 * always the real ones, and the card says in words that the picture is enlarged.
 */
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

export const ZONES = ["dada", "lengan", "pinggang", "pinggul", "peha"] as const;
export type Zone = (typeof ZONES)[number];
export type BodyCm = { dada: number; lengan: number; pinggang: number; pinggul: number; peha: number };
/** Measurements are optional in the app: a zone left empty hides its ring and label. */
export type MaybeBodyCm = { [Z in Zone]: number | null | undefined };

export interface BodyProgressViewerProps {
  gender: "male" | "female";
  /** Check-in 1 (Mula) */
  baselineCm: MaybeBodyCm;
  /** The check-in picked on the slider (Sekarang) */
  currentCm: MaybeBodyCm;
  /** cm lost when a shape key is at 1.0. Must match FULL_LOSS_CM in process_avatars.py. */
  maxLossCalibrationCm?: BodyCm;
  /** Zones whose cm are estimates: the shape follows them, but no ring or label is shown. */
  estimated?: Zone[];
  /** Turn the body to this side, in degrees (0 = front, 90 = side). A new object turns it again. */
  turn?: { deg: number };
  /** Called with the angle in degrees after a finger has turned the body. */
  onTurn?: (deg: number) => void;
  /** true once the body is on screen, false if it can't be shown on this phone. */
  onState?: (ok: boolean) => void;
  /** How many times bigger than the tape the shape change is drawn. Default SHAPE_GAIN. */
  shapeGain?: number;
  /** true = jump straight to the new shape (flipping between start and now), no easing. */
  instant?: boolean;
  /** Red see-through shell of the starting size: what is gone. Default true. */
  showGhost?: boolean;
  /** Labels at the rings. Default true. */
  showLabels?: boolean;
  lang?: "ms" | "en";
  /** Folder that holds avatar_*.glb and draco/. Default "./". */
  assetBase?: string;
  height?: number | string;
  className?: string;
  style?: CSSProperties;
}

export const DEFAULT_MAX_LOSS: BodyCm = { dada: 12, lengan: 6, pinggang: 18, pinggul: 15, peha: 10 };

export const SHAPE_GAIN = 3;
/**
 * Shape key value for a change in cm. Straight 3x for everyday results, then it eases off towards
 * 1.35, so a very big loss still shows more than a big one without the model folding in on itself.
 */
export function shapeKey(cm: number, full: number, gain: number): number {
  const x = (cm / full) * gain;
  return x < 0 ? Math.max(x, -0.6) : x <= 0.8 ? x : 0.8 + 0.55 * (1 - Math.exp(-(x - 0.8) / 0.55));
}

const GOLD = "#F5B700";
const AMBER = "#FFC53D";
const GONE = "#EF4444";
const BODY = "#3E3E4A";
const GHOST_OPACITY = 0.25;
const START_ANGLE = 40;
/** The legs fade out into the card, whatever its colour. */
const FADE = "linear-gradient(#000 calc(100% - 56px), transparent)";
/** Sideways only: the front, and as far as each side. */
const SIDE_LIMIT = THREE.MathUtils.degToRad(95);
const TEXT = {
  ms: {
    zones: { dada: "Dada", lengan: "Lengan", pinggang: "Pinggang", pinggul: "Pinggul", peha: "Peha" },
    loading: "Sedang buka model 3D", failed: "Model 3D tidak dapat dibuka pada telefon ini.", figure: "Model badan 3D, mula dan sekarang.",
  },
  en: {
    zones: { dada: "Chest", lengan: "Arms", pinggang: "Waist", pinggul: "Hips", peha: "Thighs" },
    loading: "Opening the 3D model", failed: "The 3D model can't open on this phone.", figure: "3D body model, start and now.",
  },
} as const;

/** cm lost since the start (positive = smaller), or null when either number is missing. */
function lost(zone: Zone, from: MaybeBodyCm, to: MaybeBodyCm): number | null {
  const a = from[zone], b = to[zone];
  return a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) ? null : a - b;
}

function deltaText(cm: number): string {
  const n = Math.round(Math.abs(cm) * 10) / 10;
  return n === 0 ? "0 cm" : `${cm > 0 ? "↓" : "↑"} ${n} cm`;
}

// ---------- model ----------
type MorphMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material> & {
  morphTargetDictionary: Record<string, number>;
  morphTargetInfluences: number[];
};
interface Avatar { body: MorphMesh; rings: Record<Zone, MorphMesh> }

const prepared = new WeakSet<THREE.BufferGeometry>();

/**
 * The files leave out shape-key normals to stay small, so work them out once after loading.
 * Also stores how far each zone pulls every point inwards ("shrink"), which the ghost shell uses.
 */
function prepareGeometry(geo: THREE.BufferGeometry, keys: Record<string, number>): void {
  if (prepared.has(geo)) return;
  prepared.add(geo);
  geo.computeVertexNormals();
  const base = geo.attributes.position, normal = geo.attributes.normal, n = base.count;
  // the stomach moves a bit more to the front, and the hips a bit more to the sides, where the eye looks for it
  const deepen = (key: string, axis: "x" | "z", extra: (i: number) => number) => {
    const k = keys[key], shapes = geo.morphAttributes.position, from = shapes?.[k];
    if (!shapes || !from) return;
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const e = 1 + extra(i);
      out[i * 3] = from.getX(i) * (axis === "x" ? e : 1);
      out[i * 3 + 1] = from.getY(i);
      out[i * 3 + 2] = from.getZ(i) * (axis === "z" ? e : 1);
    }
    shapes[k] = new THREE.BufferAttribute(out, 3);
  };
  deepen("morph_pinggang", "z", (i) => 0.3 * THREE.MathUtils.smoothstep(base.getZ(i), 0.02, 0.14));
  deepen("morph_pinggul", "x", () => 0.15);
  const scratch = new THREE.BufferGeometry();
  scratch.setIndex(geo.index);
  const shrink = [new Float32Array(n * 3), new Float32Array(n * 2)];
  geo.morphAttributes.normal = (geo.morphAttributes.position ?? []).map((target, k) => {
    const moved = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const dx = target.getX(i), dy = target.getY(i), dz = target.getZ(i);
      moved[i * 3] = base.getX(i) + dx;
      moved[i * 3 + 1] = base.getY(i) + dy;
      moved[i * 3 + 2] = base.getZ(i) + dz;
      const inward = -(dx * normal.getX(i) + dy * normal.getY(i) + dz * normal.getZ(i));
      if (k < 3) shrink[0][i * 3 + k] = inward;
      else shrink[1][i * 2 + k - 3] = inward;
    }
    scratch.setAttribute("position", new THREE.BufferAttribute(moved, 3));
    scratch.computeVertexNormals();
    const out = (scratch.attributes.normal.array as Float32Array).slice();
    for (let i = 0; i < n * 3; i++) out[i] -= (normal.array as Float32Array)[i];
    return new THREE.BufferAttribute(out, 3);
  });
  geo.setAttribute("shrinkA", new THREE.BufferAttribute(shrink[0], 3));
  geo.setAttribute("shrinkB", new THREE.BufferAttribute(shrink[1], 2));
  scratch.dispose();
}

function useAvatar(gender: "male" | "female", assetBase: string): Avatar {
  const { nodes } = useGLTF(`${assetBase}avatar_${gender}.glb`, `${assetBase}draco/`);
  return useMemo(() => {
    const mesh = (name: string) => {
      const m = nodes[name] as MorphMesh | undefined;
      if (!m?.geometry) throw new Error(`${name} is missing from avatar_${gender}.glb`);
      prepareGeometry(m.geometry, m.morphTargetDictionary);
      return m;
    };
    const rings = Object.fromEntries(ZONES.map((z) => [z, mesh(`Ring_${z}`)])) as Record<Zone, MorphMesh>;
    return { body: mesh("Body"), rings };
  }, [nodes, gender]);
}

// ---------- ghost shell: the starting size, visible only where something was lost ----------
const ghostVertex = /* glsl */ `
  attribute vec3 shrinkA;
  attribute vec2 shrinkB;
  uniform float uMorph[5];
  varying vec3 vN;
  varying vec3 vV;
  varying float vGap;
  void main() {
    vGap = (dot(shrinkA, vec3(uMorph[0], uMorph[1], uMorph[2])) + dot(shrinkB, vec2(uMorph[3], uMorph[4]))) * (1.0 - smoothstep(0.34, 0.42, abs(position.x)));   // not on the forearms and hands
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const ghostFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vN;
  varying vec3 vV;
  varying float vGap;
  void main() {
    float there = smoothstep(0.0015, 0.007, vGap);
    if (there < 0.02) discard;
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
    // over the body only a thin film, so the figure stays readable; past its edge both walls of the shell add up to a solid band
    float a = gl_FrontFacing ? uOpacity * 0.08 + 0.2 * rim : uOpacity * 2.0;
    gl_FragColor = vec4(uColor, a * there);
    #include <colorspace_fragment>
  }`;
// the line round the starting size: the shell again, a few pixels bigger, drawn only where the shell itself is not
const lineVertex = /* glsl */ `
  attribute vec3 shrinkA;
  attribute vec2 shrinkB;
  uniform float uMorph[5];
  uniform vec2 uSize;
  uniform float uWide;
  varying float vGap;
  void main() {
    vGap = (dot(shrinkA, vec3(uMorph[0], uMorph[1], uMorph[2])) + dot(shrinkB, vec2(uMorph[3], uMorph[4]))) * (1.0 - smoothstep(0.34, 0.42, abs(position.x)));   // not on the forearms and hands
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec2 d = normalize((normalMatrix * normal).xy + 1e-6);
    gl_Position.xy += d * uWide * 2.0 / uSize * gl_Position.w;
  }`;
const lineFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vGap;
  void main() {
    float there = smoothstep(0.003, 0.009, vGap);
    if (there < 0.02) discard;
    gl_FragColor = vec4(uColor, uOpacity * there);
    #include <colorspace_fragment>
  }`;

function Figure({ gender, assetBase, targets, instant, showGhost, showRing, pins }: {
  gender: "male" | "female"; assetBase: string; targets: number[]; instant: boolean; showGhost: boolean; showRing: Record<Zone, boolean>;
  pins: RefObject<PinEls>;
}) {
  const avatar = useAvatar(gender, assetBase);
  const invalidate = useThree((s) => s.invalidate);
  const live = useRef<number[]>([...targets]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const stillness = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }), []);
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }), []);
  const ghost = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: ghostVertex, fragmentShader: ghostFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    uniforms: { uColor: { value: new THREE.Color(GONE) }, uOpacity: { value: GHOST_OPACITY }, uMorph: { value: [0, 0, 0, 0, 0] } },
  }), []);
  const lines = useMemo(() => [{ wide: 6, opacity: 0.28 }, { wide: 2.2, opacity: 1 }].map((l) => new THREE.ShaderMaterial({
    vertexShader: lineVertex, fragmentShader: lineFragment, transparent: true, depthWrite: false, side: THREE.BackSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
    uniforms: { uColor: { value: new THREE.Color(AMBER) }, uOpacity: { value: l.opacity }, uWide: { value: l.wide }, uSize: { value: new THREE.Vector2(1, 1) }, uMorph: { value: [0, 0, 0, 0, 0] } },
  })), []);
  useEffect(() => () => { [ghost, ringMat, bodyMat, ...lines].forEach((m) => m.dispose()); }, [ghost, ringMat, bodyMat, lines]);

  // React builds each mesh before it has its geometry, so the shape keys have to be hooked up here
  const hook = (i: number) => (m: THREE.Mesh | null) => { m?.updateMorphTargets(); meshes.current[i] = m; };
  const keys = avatar.body.morphTargetDictionary;
  const apply = () => {
    for (const m of meshes.current) {
      if (!m?.morphTargetInfluences) continue;
      ZONES.forEach((z, i) => { m.morphTargetInfluences![keys[`morph_${z}`]] = live.current[i]; });
    }
    for (const m of [ghost, ...lines]) m.uniforms.uMorph.value = live.current;
  };
  useLayoutEffect(() => { apply(); invalidate(); });

  // Drawing stops once the figure is still, so the card costs no battery while nobody touches it.
  useFrame(({ camera, size }, delta) => {
    const k = stillness || instant ? 1 : 1 - Math.exp(-Math.min(delta, 1 / 30) * 9);
    let moving = false;
    targets.forEach((to, i) => {
      const next = THREE.MathUtils.lerp(live.current[i], to, k);
      const done = Math.abs(next - to) < 0.0005;
      live.current[i] = done ? to : next;
      if (!done) moving = true;
    });
    apply();
    for (const l of lines) l.uniforms.uSize.value.set(size.width, size.height);
    placePins(pins.current, meshes.current, camera, size.width, size.height);
    if (moving) invalidate();
  });

  return (
    <group key={gender}>
      <mesh ref={hook(0)} geometry={avatar.body.geometry} material={bodyMat} />
      {ZONES.map((z, i) => (
        <mesh key={z} ref={hook(i + 1)} geometry={avatar.rings[z].geometry}
          material={ringMat} visible={showRing[z]} />
      ))}
      {showGhost && <mesh ref={(m) => { m?.updateMorphTargets(); }} geometry={avatar.body.geometry} material={ghost} renderOrder={2} />}
      {showGhost && lines.map((l, i) => <mesh key={l.uuid} ref={(m) => { m?.updateMorphTargets(); }} geometry={avatar.body.geometry} material={l} renderOrder={3 + i} />)}
    </group>
  );
}

// ---------- labels: a pill at the edge of the card, and a line from it to the tape ring ----------
const PIN_SIDE: Record<Zone, 1 | -1> = { dada: -1, lengan: 1, pinggang: -1, pinggul: 1, peha: 1 };
/** How far the pill sits above (-) or below (+) its ring, in pixels. */
const PIN_LIFT: Record<Zone, number> = { dada: -46, lengan: -46, pinggang: 6, pinggul: 0, peha: 24 };
const PIN_GAP = 6;
type PinEls = Partial<Record<Zone, { pill: HTMLDivElement | null; line: SVGLineElement | null; dot: SVGCircleElement | null }>>;

const spot = new THREE.Vector3();
/** The outermost point of a ring on screen, on the side where its label is. */
function ringEdge(ring: THREE.Mesh, side: 1 | -1, camera: THREE.Camera, w: number, h: number): [number, number] {
  const n = ring.geometry.attributes.position.count;
  let best = -Infinity, x = 0, y = 0;
  for (let i = 0; i < n; i += 3) {
    ring.getVertexPosition(i, spot).project(camera);
    if (spot.x * side > best) { best = spot.x * side; x = (spot.x + 1) / 2 * w; y = (1 - spot.y) / 2 * h; }
  }
  return [x, y];
}
function placePins(pins: PinEls, meshes: (THREE.Mesh | null)[], camera: THREE.Camera, w: number, h: number): void {
  camera.updateMatrixWorld();   // the camera may have turned since the last picture
  const floor = { "1": 4, "-1": 4 };   // the lowest free spot on each side
  ZONES.forEach((z, i) => {
    const el = pins[z], ring = meshes[i + 1];
    if (!el?.pill || !el.line || !el.dot || !ring) return;
    const side = PIN_SIDE[z], key = String(side) as "1" | "-1", [x, y] = ringEdge(ring, side, camera, w, h), tall = el.pill.offsetHeight;
    const top = Math.max(floor[key], y + PIN_LIFT[z] - tall / 2);
    floor[key] = top + tall + PIN_GAP;
    el.pill.style.transform = `translateY(${top.toFixed(1)}px)`;
    const inner = side < 0 ? el.pill.offsetWidth : w - el.pill.offsetWidth;
    const set = (n: SVGElement, v: Record<string, number>) => { for (const k in v) n.setAttribute(k, v[k].toFixed(1)); };
    set(el.line, { x1: inner, y1: top + tall / 2, x2: x, y2: y });
    set(el.dot, { cx: x, cy: y });
  });
}

const pinStyle: CSSProperties = {
  position: "absolute", top: 0, boxSizing: "border-box", whiteSpace: "nowrap", font: "700 14px/1.15 Inter, system-ui, sans-serif", color: "#fff",
  background: "rgba(11,11,14,.9)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 12, padding: "6px 9px",
};

function Pins({ pins, deltas, lang }: { pins: RefObject<PinEls>; deltas: Record<Zone, number | null>; lang: "ms" | "en" }) {
  const zones = ZONES.filter((z) => deltas[z] != null);
  const keep = (z: Zone, k: "pill" | "line" | "dot") => (n: Element | null) => {
    const el = (pins.current[z] ??= { pill: null, line: null, dot: null });
    (el as Record<string, Element | null>)[k] = n;
  };
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", userSelect: "none" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        {zones.map((z) => (
          <g key={z}>
            <line ref={keep(z, "line")} stroke="#fff" strokeOpacity={0.85} strokeWidth={1.5} />
            <circle ref={keep(z, "dot")} r={3.5} fill={GOLD} stroke="#0B0B0E" strokeWidth={1.5} />
          </g>
        ))}
      </svg>
      {zones.map((z) => (
        <div key={z} ref={keep(z, "pill")} style={{ ...pinStyle, [PIN_SIDE[z] < 0 ? "left" : "right"]: 0 }}>
          {TEXT[lang].zones[z]}
          <b style={{ display: "block", marginTop: 1, color: deltas[z]! > 0.04 ? AMBER : "#fff", fontWeight: 800, fontSize: 15, fontVariantNumeric: "tabular-nums" }}>{deltaText(deltas[z]!)}</b>
        </div>
      ))}
    </div>
  );
}

// ---------- stage ----------
const FRAME = { female: { low: 0.28, high: 1.69 }, male: { low: 0.30, high: 1.73 } };

function Stage({ gender, turn, onTurn }: { gender: "male" | "female"; turn?: { deg: number }; onTurn?: (deg: number) => void }) {
  const { camera, gl, size, invalidate } = useThree();
  const goal = useRef<number | null>(null);
  const angle = () => Math.atan2(camera.position.x, camera.position.z);
  useEffect(() => { if (turn) { goal.current = THREE.MathUtils.degToRad(turn.deg); invalidate(); } }, [turn, invalidate]);
  const { low, high } = FRAME[gender];
  const middle = (low + high) / 2;
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    // fit head to knee, and always leave room for both hands
    const distance = Math.max((high - low) / 2 / half, 0.59 / (half * (size.width / size.height)));
    const turn = Math.atan2(cam.position.x, cam.position.z);
    cam.position.set(Math.sin(turn) * distance, middle, Math.cos(turn) * distance);
    cam.lookAt(0, middle, 0);
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, low, high, middle, invalidate]);
  // sideways drags turn the body, up and down still scrolls the page
  useEffect(() => { gl.domElement.style.touchAction = "pan-y"; });
  // the lights go round with the view, so the side and the back look as clear as the front
  const lights = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (goal.current != null) {   // a tap on Front, 40° or Side
      const from = angle(), still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      let to = still ? goal.current : THREE.MathUtils.lerp(from, goal.current, 1 - Math.exp(-Math.min(delta, 1 / 30) * 7));
      if (Math.abs(to - goal.current) < 0.004) { to = goal.current; goal.current = null; }
      const r = Math.hypot(camera.position.x, camera.position.z);
      camera.position.set(Math.sin(to) * r, camera.position.y, Math.cos(to) * r);
      camera.lookAt(0, middle, 0);
      invalidate();
    }
    lights.current!.rotation.y = angle();
  });
  return (
    <>
      <group ref={lights}>
        <hemisphereLight args={["#eef2ff", "#2a2a33", 1.1]} />
        <directionalLight color="#ffffff" intensity={2.6} position={[-2.4, 3.2, 2.8]} />
        <directionalLight color="#ffffff" intensity={0.7} position={[3, 1.2, 2.6]} />
        <directionalLight color="#ffffff" intensity={2.2} position={[2.6, 2.2, -3]} />
        <directionalLight color="#ffffff" intensity={2.2} position={[-3, 1.4, -2.6]} />
      </group>
      <OrbitControls makeDefault target={[0, middle, 0]} enableZoom={false} enablePan={false} rotateSpeed={0.8}
        minPolarAngle={Math.PI / 2} maxPolarAngle={Math.PI / 2} minAzimuthAngle={-SIDE_LIMIT} maxAzimuthAngle={SIDE_LIMIT}
        onStart={() => { goal.current = null; }} onEnd={() => onTurn?.(Math.round(THREE.MathUtils.radToDeg(angle())))} />
    </>
  );
}

class Fallback extends Component<{ text: string; onFail?: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail?.(); }
  render() { return this.state.failed ? <Notice>{this.props.text}</Notice> : this.props.children; }
}

const Notice = ({ children }: { children: ReactNode }) => (
  <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#A1A1AA", font: "500 13px Inter, system-ui, sans-serif", textAlign: "center", padding: 20 }}>{children}</div>
);

export default function BodyProgressViewer({
  gender, baselineCm, currentCm, maxLossCalibrationCm = DEFAULT_MAX_LOSS, shapeGain = SHAPE_GAIN, instant = false, estimated = [], turn, onTurn, onState, showGhost = true, showLabels = true,
  lang = "ms", assetBase = "./", height = 400, className, style,
}: BodyProgressViewerProps) {
  const t = TEXT[lang];
  const [ready, setReady] = useState(false);
  const deltas = Object.fromEntries(ZONES.map((z) => [z, lost(z, baselineCm, currentCm)])) as Record<Zone, number | null>;
  const targets = ZONES.map((z) => shapeKey(deltas[z] ?? 0, maxLossCalibrationCm[z], shapeGain));
  const pins = useRef<PinEls>({});
  const [first] = useState(() => THREE.MathUtils.degToRad(turn?.deg ?? START_ANGLE));
  const measured = (z: Zone) => baselineCm[z] != null && !estimated.includes(z);
  const showRing = Object.fromEntries(ZONES.map((z) => [z, measured(z)])) as Record<Zone, boolean>;
  const shown = Object.fromEntries(ZONES.map((z) => [z, measured(z) ? deltas[z] : null])) as Record<Zone, number | null>;
  useEffect(() => { if (ready) onState?.(true); }, [ready]);
  const summary = ZONES.filter((z) => shown[z] != null).map((z) => `${t.zones[z]} ${deltaText(shown[z]!)}`).join(", ");

  return (
    <div className={className} role="img" aria-label={`${t.figure} ${summary}`}
      style={{ position: "relative", width: "100%", height, overflow: "hidden", background: "#141419", cursor: "grab", ...style }}>
      <Fallback text={t.failed} onFail={() => onState?.(false)}>
        {!ready && <Notice>{t.loading}</Notice>}
        <Canvas flat frameloop="demand" style={{ maskImage: FADE, WebkitMaskImage: FADE }} dpr={[1, 2]} camera={{ fov: 20, position: [Math.sin(first) * 4, 1, Math.cos(first) * 4], near: 0.1, far: 30 }}
          gl={{ antialias: true, alpha: true, stencil: true, powerPreference: "low-power" }}>
          <Stage gender={gender} turn={turn} onTurn={onTurn} />
          <Suspense fallback={null}>
            <Figure gender={gender} assetBase={assetBase} targets={targets} instant={instant} showGhost={showGhost} showRing={showRing} pins={pins} />
            <Ready onReady={setReady} />
          </Suspense>
        </Canvas>
        {ready && showLabels && <Pins pins={pins} deltas={shown} lang={lang} />}
      </Fallback>
    </div>
  );
}

function Ready({ onReady }: { onReady: (v: boolean) => void }) {
  useEffect(() => { onReady(true); return () => onReady(false); }, [onReady]);
  return null;
}
