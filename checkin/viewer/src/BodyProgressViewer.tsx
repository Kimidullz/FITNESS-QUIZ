/**
 * 3D "Mula vs Sekarang" body for the check-in card.
 *
 * The models come from generate_avatars.py: a dressed man and woman that go from a heavy body
 * (shape keys at 0) to a slim one (shape keys at 1). MODEL_CM holds the tape numbers at both ends,
 * so the figure is drawn at the client's own size. Nothing is exaggerated.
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
  /** The client's height. The same waist looks bigger on a shorter person. */
  heightCm?: number | null;
  /** Yellow shell of the starting size. Default true. */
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

/** Tape numbers of the models, [shape key 0, shape key 1]. generate_avatars.py prints them. */
export const MODEL_CM: Record<"female" | "male", { height: number } & Record<Zone, [number, number]>> = {
  female: { height: 158, dada: [116.5, 83.9], lengan: [35.2, 23.3], pinggang: [122.6, 72.0], pinggul: [122.9, 87.2], peha: [68.7, 46.0] },
  male: { height: 172, dada: [125.4, 92.3], lengan: [36.9, 27.4], pinggang: [132.3, 79.6], pinggul: [119.0, 88.4], peha: [64.7, 46.6] },
};
/** Shapes stay natural a little past both ends. */
const KEY_RANGE: [number, number] = [-0.2, 1.15];

const YELLOW = "#FFD600";
const GHOST_OPACITY = 0.18;
const TURN_LIMIT = THREE.MathUtils.degToRad(5);
const TEXT = {
  ms: {
    zones: { dada: "Dada", lengan: "Lengan", pinggang: "Pinggang", pinggul: "Pinggul", peha: "Peha" },
    loading: "Sedang buka model 3D", failed: "Model 3D tak dapat dibuka pada phone ni.", figure: "Model badan 3D, mula dan sekarang.",
  },
  en: {
    zones: { dada: "Chest", lengan: "Arm", pinggang: "Waist", pinggul: "Hips", peha: "Thigh" },
    loading: "Opening the 3D model", failed: "The 3D model can't open on this phone.", figure: "3D body model, start and now.",
  },
} as const;

/** cm lost since the start (positive = smaller), or null when either number is missing. */
function lost(zone: Zone, from: MaybeBodyCm, to: MaybeBodyCm): number | null {
  const a = from[zone], b = to[zone];
  return a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) ? null : a - b;
}

/** Shape key values for a set of tape numbers. A zone without a number follows the others. */
function shapeFor(cm: MaybeBodyCm, gender: "male" | "female", heightCm?: number | null): number[] {
  const model = MODEL_CM[gender], scale = heightCm ? model.height / heightCm : 1;
  const known = ZONES.map((z) => {
    const v = cm[z], [big, small] = model[z];
    return v == null || !Number.isFinite(v) ? null : THREE.MathUtils.clamp((big - v * scale) / (big - small), ...KEY_RANGE);
  });
  const given = known.filter((v): v is number => v != null);
  const rest = given.length ? given.reduce((a, b) => a + b, 0) / given.length : 0.5;
  return known.map((v) => v ?? rest);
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
/** Tape lines are drawn on the waist and arm only. */
const RING_ZONES = ["pinggang", "lengan"] as const;
/** Parts that get the starting-size shell. */
const SHELL = ["Top", "Pants", "Tudung", "Skin"];
interface Avatar { parts: MorphMesh[]; shell: MorphMesh[]; rings: { zone: Zone; mesh: MorphMesh }[] }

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
    const all = Object.values(nodes).filter((n): n is MorphMesh => (n as THREE.Mesh).isMesh);
    all.forEach((m) => prepareGeometry(m.geometry));
    const face = all.find((m) => m.name === "Head")?.material as THREE.MeshStandardMaterial | undefined;
    if (face) { face.emissive.copy(face.color); face.emissiveIntensity = 0.28; } // no beard-like shadow under the chin
    const rings = RING_ZONES.map((zone) => ({ zone, mesh: all.find((m) => m.name === `Ring_${zone}`)! }));
    const parts = all.filter((m) => !m.name.startsWith("Ring_"));
    if (!parts.length || rings.some((r) => !r.mesh)) throw new Error(`avatar_${gender}.glb is not complete`);
    return { parts, rings, shell: parts.filter((m) => SHELL.includes(m.name)) };
  }, [nodes, gender]);
}

// ---------- ghost shell: the starting size, visible only where something was lost ----------
const ghostVertex = /* glsl */ `
  attribute vec3 shrinkA;
  attribute vec2 shrinkB;
  uniform float uLost[5];
  varying vec3 vN;
  varying vec3 vV;
  varying float vGap;
  #include <morphtarget_pars_vertex>
  void main() {
    vGap = dot(shrinkA, vec3(uLost[0], uLost[1], uLost[2])) + dot(shrinkB, vec2(uLost[3], uLost[4]));
    vec3 objectNormal = normal;
    vec3 transformed = position;
    #include <morphinstance_vertex>
    #include <morphnormal_vertex>
    #include <morphtarget_vertex>
    vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
    vN = normalize(normalMatrix * objectNormal);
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
    gl_FragColor = vec4(uColor, uOpacity * (0.22 + 4.4 * rim) * there);
    #include <colorspace_fragment>
  }`;

function Figure({ gender, assetBase, start, targets, showGhost, showRing }: {
  gender: "male" | "female"; assetBase: string; start: number[]; targets: number[]; showGhost: boolean; showRing: Record<Zone, boolean>;
}) {
  const avatar = useAvatar(gender, assetBase);
  const invalidate = useThree((s) => s.invalidate);
  const live = useRef<number[]>([...targets]);
  const meshes = useRef<Record<string, THREE.Mesh | null>>({});
  const stillness = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const ghost = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: ghostVertex, fragmentShader: ghostFragment, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(YELLOW) }, uOpacity: { value: GHOST_OPACITY }, uLost: { value: [0, 0, 0, 0, 0] } },
  }), []);
  useEffect(() => () => ghost.dispose(), [ghost]);

  // React builds each mesh before it has its geometry, so the shape keys have to be hooked up here
  const hook = (id: string) => (m: THREE.Mesh | null) => { m?.updateMorphTargets(); meshes.current[id] = m; };
  const apply = () => {
    for (const [id, m] of Object.entries(meshes.current)) {
      if (!m?.morphTargetInfluences) continue;
      const shape = id.startsWith("shell") ? start : live.current; // the shell stays at the starting size
      ZONES.forEach((_, i) => { m.morphTargetInfluences![i] = shape[i]; });
    }
    ghost.uniforms.uLost.value = live.current.map((v, i) => v - start[i]);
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
      {avatar.parts.map((m) => <mesh key={m.name} ref={hook(m.name)} geometry={m.geometry} material={m.material} frustumCulled={false} />)}
      {avatar.rings.map(({ zone, mesh }) => (
        <mesh key={zone} ref={hook(mesh.name)} geometry={mesh.geometry} material={mesh.material} visible={showRing[zone]} />
      ))}
      {showGhost && avatar.shell.map((m) => <mesh key={`shell${m.name}`} ref={hook(`shell${m.name}`)} geometry={m.geometry} material={ghost} renderOrder={2} />)}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}><circleGeometry args={[0.42, 48]} /><meshBasicMaterial color="#1d1d1f" /></mesh>
    </group>
  );
}

// ---------- labels at the height of each tape line ----------
const LABEL_Y: Record<"female" | "male", BodyCm> = {
  female: { dada: 1.15, lengan: 1.06, pinggang: 0.94, pinggul: 0.81, peha: 0.70 },
  male: { dada: 1.25, lengan: 1.21, pinggang: 1.04, pinggul: 0.90, peha: 0.78 },
};
const PIN_SIDE: Record<Zone, 1 | -1> = { dada: -1, lengan: 1, pinggang: -1, pinggul: 1, peha: -1 };

const pinStyle: CSSProperties = {
  display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", pointerEvents: "none", userSelect: "none",
  font: "600 11.5px/1 Manrope, system-ui, sans-serif", color: "#fff", background: "rgba(17,17,17,.82)",
  border: "1px solid rgba(255,214,0,.45)", borderRadius: 99, padding: "5px 9px",
};

const pinNarrow: CSSProperties = { flexDirection: "column", alignItems: "flex-start", gap: 3, borderRadius: 9, padding: "5px 7px", fontSize: 11 };

function Pins({ gender, deltas, lang }: {
  gender: "male" | "female"; deltas: Record<Zone, number | null>; lang: "ms" | "en";
}) {
  const groups = useRef<Partial<Record<Zone, THREE.Group | null>>>({});
  const right = useMemo(() => new THREE.Vector3(), []);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const narrow = useThree((s) => s.size.width < 480);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const heights = LABEL_Y[gender];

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
            <b style={{ color: cm > 0.04 ? YELLOW : "#fff", fontWeight: 800 }}>{deltaText(cm)}</b>
          </div>
        </Html>
      </group>
    );
  });
}

// ---------- stage ----------
const FRAME = { female: { low: -0.05, high: 1.63 }, male: { low: -0.05, high: 1.78 } };

function Stage({ gender }: { gender: "male" | "female" }) {
  const { camera, gl, size, invalidate } = useThree();
  const { low, high } = FRAME[gender];
  const middle = (low + high) / 2;
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    // fit the whole body, and always leave room for both hands
    const distance = Math.max((high - low) / 2 / half, 0.41 / (half * (size.width / size.height)));
    const turn = Math.atan2(cam.position.x, cam.position.z);
    cam.position.set(Math.sin(turn) * distance, middle, Math.cos(turn) * distance);
    cam.lookAt(0, middle, 0);
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, low, high, middle, invalidate]);
  // sideways drags turn the body, up and down still scrolls the page
  useEffect(() => { gl.domElement.style.touchAction = "pan-y"; });
  return (
    <>
      <hemisphereLight args={["#ffffff", "#cdbdb2", 2.2]} />
      <directionalLight color="#fff6ea" intensity={2.2} position={[-1.8, 3.2, 3.4]} />
      <directionalLight color="#ffffff" intensity={0.8} position={[3, 1.2, 2.6]} />
      <directionalLight color="#fff0c0" intensity={1.8} position={[2.4, 2.4, -3]} />
      <directionalLight color="#fff0c0" intensity={1.2} position={[-3, 1.6, -2.6]} />
      <OrbitControls makeDefault target={[0, middle, 0]} enableZoom={false} enablePan={false} rotateSpeed={0.8}
        minPolarAngle={Math.PI / 2 - TURN_LIMIT} maxPolarAngle={Math.PI / 2 + TURN_LIMIT} />
    </>
  );
}

class Fallback extends Component<{ text: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Notice>{this.props.text}</Notice> : this.props.children; }
}

const Notice = ({ children }: { children: ReactNode }) => (
  <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#9a9a9a", font: "500 13px Manrope, system-ui, sans-serif", textAlign: "center", padding: 20 }}>{children}</div>
);

export default function BodyProgressViewer({
  gender, baselineCm, currentCm, heightCm, showGhost = true, showLabels = true,
  lang = "ms", assetBase = "./", height = 400, className, style,
}: BodyProgressViewerProps) {
  const t = TEXT[lang];
  const [ready, setReady] = useState(false);
  const deltas = Object.fromEntries(ZONES.map((z) => [z, lost(z, baselineCm, currentCm)])) as Record<Zone, number | null>;
  const start = shapeFor(baselineCm, gender, heightCm), targets = shapeFor(currentCm, gender, heightCm);
  const showRing = Object.fromEntries(ZONES.map((z) => [z, baselineCm[z] != null])) as Record<Zone, boolean>;
  const summary = ZONES.filter((z) => deltas[z] != null).map((z) => `${t.zones[z]} ${deltaText(deltas[z]!)}`).join(", ");

  return (
    <div className={className} role="img" aria-label={`${t.figure} ${summary}`}
      style={{ position: "relative", width: "100%", height, overflow: "hidden", background: "#111111", cursor: "grab", ...style }}>
      <Fallback text={t.failed}>
        {!ready && <Notice>{t.loading}</Notice>}
        <Canvas flat frameloop="demand" dpr={[1, 2]} camera={{ fov: 20, position: [0, 1, 4], near: 0.1, far: 30 }}
          gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}>
          <Stage gender={gender} />
          <Suspense fallback={null}>
            <Figure gender={gender} assetBase={assetBase} start={start} targets={targets} showGhost={showGhost} showRing={showRing} />
            {showLabels && <Pins gender={gender} deltas={deltas} lang={lang} />}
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
