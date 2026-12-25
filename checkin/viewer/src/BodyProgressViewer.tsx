/**
 * 3D "Mula vs Sekarang" body for the check-in card.
 *
 * The models come from process_avatars.py. A shape key at 1.0 takes exactly
 * DEFAULT_MAX_LOSS cm off that zone, so the figure is true to the tape: nothing is exaggerated.
 */
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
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
  /** Gold see-through shell of the starting size. Default true. */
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

const GOLD = "#F5B700";
const BODY = "#1E1E22";
const GHOST_OPACITY = 0.15;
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
function prepareGeometry(geo: THREE.BufferGeometry): void {
  if (prepared.has(geo)) return;
  prepared.add(geo);
  geo.computeVertexNormals();
  const base = geo.attributes.position, normal = geo.attributes.normal, n = base.count;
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
      prepareGeometry(m.geometry);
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
    vGap = dot(shrinkA, vec3(uMorph[0], uMorph[1], uMorph[2])) + dot(shrinkB, vec2(uMorph[3], uMorph[4]));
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
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
    float there = smoothstep(0.0008, 0.004, vGap);
    // over the body only a thin film, so the dark figure stays readable; past its edge the full shell shows how much is gone
    float a = gl_FrontFacing ? uOpacity * 0.35 + 0.5 * rim : uOpacity * 2.2;
    gl_FragColor = vec4(uColor, a * there);
    #include <colorspace_fragment>
  }`;

function Figure({ gender, assetBase, targets, showGhost, showRing }: {
  gender: "male" | "female"; assetBase: string; targets: number[]; showGhost: boolean; showRing: Record<Zone, boolean>;
}) {
  const avatar = useAvatar(gender, assetBase);
  const invalidate = useThree((s) => s.invalidate);
  const live = useRef<number[]>([...targets]);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const stillness = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }), []);
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide }), []);
  const ghost = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: ghostVertex, fragmentShader: ghostFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(GOLD) }, uOpacity: { value: GHOST_OPACITY }, uMorph: { value: [0, 0, 0, 0, 0] } },
  }), []);
  useEffect(() => () => { ghost.dispose(); ringMat.dispose(); bodyMat.dispose(); }, [ghost, ringMat, bodyMat]);

  // React builds each mesh before it has its geometry, so the shape keys have to be hooked up here
  const hook = (i: number) => (m: THREE.Mesh | null) => { m?.updateMorphTargets(); meshes.current[i] = m; };
  const keys = avatar.body.morphTargetDictionary;
  const apply = () => {
    for (const m of meshes.current) {
      if (!m?.morphTargetInfluences) continue;
      ZONES.forEach((z, i) => { m.morphTargetInfluences![keys[`morph_${z}`]] = live.current[i]; });
    }
    ghost.uniforms.uMorph.value = live.current;
  };
  useLayoutEffect(() => { apply(); invalidate(); });

  // Drawing stops once the figure is still, so the card costs no battery while nobody touches it.
  useFrame((_, delta) => {
    const k = stillness ? 1 : 1 - Math.exp(-Math.min(delta, 1 / 30) * 9);
    let moving = false;
    targets.forEach((to, i) => {
      const next = THREE.MathUtils.lerp(live.current[i], to, k);
      const done = Math.abs(next - to) < 0.0005;
      live.current[i] = done ? to : next;
      if (!done) moving = true;
    });
    apply();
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
    </group>
  );
}

// ---------- labels at the rings ----------
const PIN_SIDE: Record<Zone, 1 | -1> = { dada: -1, lengan: 1, pinggang: -1, pinggul: 1, peha: -1 };

/** Metres above or below the ring, so no label sits on an arm or a hand. */
const PIN_LIFT: Record<Zone, number> = { dada: 0.19, lengan: 0.19, pinggang: -0.13, pinggul: 0, peha: 0 };

const pinStyle: CSSProperties = {
  display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", pointerEvents: "none", userSelect: "none",
  font: "600 11.5px/1 Inter, system-ui, sans-serif", color: "#fff", background: "rgba(11,11,14,.82)",
  border: "1px solid rgba(245,183,0,.45)", borderRadius: 99, padding: "5px 9px",
};

const pinNarrow: CSSProperties = { flexDirection: "column", alignItems: "flex-start", gap: 3, borderRadius: 9, padding: "5px 7px", fontSize: 11 };

function Pins({ gender, assetBase, deltas, lang }: {
  gender: "male" | "female"; assetBase: string; deltas: Record<Zone, number | null>; lang: "ms" | "en";
}) {
  const { rings } = useAvatar(gender, assetBase);
  const groups = useRef<Partial<Record<Zone, THREE.Group | null>>>({});
  const right = useMemo(() => new THREE.Vector3(), []);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const narrow = useThree((s) => s.size.width < 480);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const heights = useMemo(() => Object.fromEntries(ZONES.map((z) => {
    const g = rings[z].geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return [z, g.boundingBox!.getCenter(new THREE.Vector3()).y + PIN_LIFT[z]];
  })) as Record<Zone, number>, [rings]);

  // labels keep to the left and right edge of the card while the body turns between them
  useFrame(() => {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const cam = camera as THREE.PerspectiveCamera;
    const half = Math.hypot(cam.position.x, cam.position.z) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * aspect;
    const edge = Math.min(half - 0.025, 0.86); // stay near the body on a wide card
    for (const z of ZONES) {
      const g = groups.current[z];
      if (!g) continue;
      const x = right.x * PIN_SIDE[z] * edge, zz = right.z * PIN_SIDE[z] * edge;
      if (Math.abs(g.position.x - x) + Math.abs(g.position.z - zz) < 1e-5 && g.position.y === heights[z]) continue;
      g.position.set(x, heights[z], zz);
      invalidate(2); // the label itself follows one frame later
    }
  });
  useLayoutEffect(() => { invalidate(3); });

  return ZONES.map((z) => {
    const cm = deltas[z];
    if (cm == null) return null;
    return (
      <group key={z} ref={(g) => { groups.current[z] = g; }}>
        <Html zIndexRange={[4, 0]} style={{ transform: `translate(${PIN_SIDE[z] > 0 ? "-100%" : "0"}, -50%)` }}>
          <div style={narrow ? { ...pinStyle, ...pinNarrow } : pinStyle}>
            <span>{TEXT[lang].zones[z]}</span>
            <b style={{ color: cm > 0.04 ? GOLD : "#fff", fontWeight: 800 }}>{deltaText(cm)}</b>
          </div>
        </Html>
      </group>
    );
  });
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
    if (goal.current != null) {   // a tap on Front, 45° or Side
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
        <hemisphereLight args={["#e6edff", "#17171b", 1]} />
        <directionalLight color="#dbe7ff" intensity={3.4} position={[-2.4, 3.2, 2.8]} />
        <directionalLight color="#ffffff" intensity={1.1} position={[3, 1.2, 2.6]} />
        <directionalLight color="#ffffff" intensity={6} position={[2.6, 2.2, -3]} />
        <directionalLight color="#ffffff" intensity={5} position={[-3, 1.4, -2.6]} />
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
  gender, baselineCm, currentCm, maxLossCalibrationCm = DEFAULT_MAX_LOSS, estimated = [], turn, onTurn, onState, showGhost = true, showLabels = true,
  lang = "ms", assetBase = "./", height = 400, className, style,
}: BodyProgressViewerProps) {
  const t = TEXT[lang];
  const [ready, setReady] = useState(false);
  const deltas = Object.fromEntries(ZONES.map((z) => [z, lost(z, baselineCm, currentCm)])) as Record<Zone, number | null>;
  // a gain shows too (below 0), down to half a step, which is as far as the shapes stay natural
  const targets = ZONES.map((z) => THREE.MathUtils.clamp((deltas[z] ?? 0) / maxLossCalibrationCm[z], -0.5, 1));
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
        <Canvas flat frameloop="demand" style={{ maskImage: FADE, WebkitMaskImage: FADE }} dpr={[1, 2]} camera={{ fov: 20, position: [0, 1, 4], near: 0.1, far: 30 }}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}>
          <Stage gender={gender} turn={turn} onTurn={onTurn} />
          <Suspense fallback={null}>
            <Figure gender={gender} assetBase={assetBase} targets={targets} showGhost={showGhost} showRing={showRing} />
            {showLabels && <Pins gender={gender} assetBase={assetBase} deltas={shown} lang={lang} />}
            <Ready onReady={setReady} />
          </Suspense>
        </Canvas>
      </Fallback>
    </div>
  );
}

function Ready({ onReady }: { onReady: (v: boolean) => void }) {
  useEffect(() => { onReady(true); return () => onReady(false); }, [onReady]);
  return null;
}
