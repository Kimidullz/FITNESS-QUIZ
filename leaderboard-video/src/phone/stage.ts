// The 3D numbers, crown and podium of the Ranking video without React, so they also run inside the coach page on a phone.
// `npm run build:stage` turns this file into checkin/vendor/stage3d.js. checkin/coach/video.js calls it.
import {
	BoxGeometry,
	CanvasTexture,
	CircleGeometry,
	Color,
	CylinderGeometry,
	DirectionalLight,
	AmbientLight,
	DoubleSide,
	Group,
	Mesh,
	MeshBasicMaterial,
	MeshStandardMaterial,
	NeutralToneMapping,
	PerspectiveCamera,
	Plane,
	PlaneGeometry,
	PMREMGenerator,
	PointLight,
	Scene,
	SphereGeometry,
	type Texture,
	TorusGeometry,
	Vector3,
	WebGLRenderer,
	type BufferGeometry,
	type Material,
} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {Tone} from '../data/rankingData';
import {
	CROWN,
	crownGeometry,
	crownPoint,
	letterGeometry,
	METAL,
	projector,
	type View,
} from '../three/metal';

// The curves come from video.js, so everything on the screen lands together. Time is in frames, 30 to a beat.
type Motion = {
	slam: (frame: number, at: number) => number;
	ease: (
		frame: number,
		from: number,
		frames: number,
		a?: number,
		b?: number,
	) => number;
	decay: (frame: number, at: number, frames: number) => number;
};
// ... and so do the colours: red, and the mid and light shade of each metal
type Look = {red: string} & Record<Tone, {mid: string; light: string}>;
type Place = 1 | 2 | 3;
const TONE: Record<Place, Tone> = {1: 'gold', 2: 'silver', 3: 'bronze'};
const LAND = 30;
const R = 2.15;

const metal = (tone: Tone, clip: Plane[] = []) =>
	new MeshStandardMaterial({
		...METAL[tone],
		metalness: 1,
		clippingPlanes: clip,
	});

const crown = (jewels: string) => {
	const all = new Group();
	const gold = metal('gold');
	gold.side = DoubleSide;
	const red = new MeshStandardMaterial({
		color: jewels,
		metalness: 0.2,
		roughness: 0.08,
	});
	const put = (
		geometry: BufferGeometry,
		material: Material,
		x: number,
		y: number,
		z: number,
	) => {
		const mesh = new Mesh(geometry, material);
		mesh.position.set(x, y, z);
		all.add(mesh);
		return mesh;
	};
	put(crownGeometry(), gold, 0, 0, 0);
	for (const y of [0.03, 0.25])
		put(
			new TorusGeometry(1.02 + y * CROWN.flare, 0.055, 14, 72),
			gold,
			0,
			y,
			0,
		).rotation.x = Math.PI / 2;
	const tip = 1 + CROWN.flare * crownPoint(0);
	const ball = new SphereGeometry(0.105, 20, 14);
	const gem = new SphereGeometry(0.085, 18, 12);
	for (let i = 0; i < CROWN.points; i++) {
		const a = (i / CROWN.points) * Math.PI * 2;
		const b = a + Math.PI / CROWN.points;
		put(ball, gold, Math.sin(a) * tip, crownPoint(0) + 0.06, Math.cos(a) * tip);
		put(gem, red, Math.sin(b) * 1.05, 0.14, Math.cos(b) * 1.05);
	}
	return all;
};

const shadowTexture = () => {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 256;
	const g = canvas.getContext('2d');
	if (g) {
		const soft = g.createRadialGradient(128, 128, 10, 128, 128, 126);
		soft.addColorStop(0, 'rgba(0,0,0,1)');
		soft.addColorStop(0.45, 'rgba(0,0,0,.75)');
		soft.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = soft;
		g.fillRect(0, 0, 256, 256);
	}
	return new CanvasTexture(canvas);
};

export const create = ({slam, ease, decay}: Motion, look: Look, scale = 1) => {
	const canvas = document.createElement('canvas');
	const gl = new WebGLRenderer({
		canvas,
		antialias: true,
		alpha: true,
		preserveDrawingBuffer: true,
	});
	gl.toneMapping = NeutralToneMapping;
	gl.localClippingEnabled = true;
	const camera = new PerspectiveCamera(28, 1, 0.1, 100);

	// A photo studio with softboxes, the same one as src/three/Studio.tsx
	const studios = new Map<Tone, Texture>();
	const studio = (tone: Tone) => {
		const known = studios.get(tone);
		if (known) return known;
		const {light, mid} = look[tone];
		const room = new Scene();
		room.background = new Color('#1b1b20');
		const box = (
			power: number,
			at: [number, number, number],
			size: [number, number],
			turn: [number, number, number] | null,
			color = '#ffffff',
		) => {
			const mesh = new Mesh(
				new PlaneGeometry(...size),
				new MeshBasicMaterial({
					color: new Color(color).multiplyScalar(power),
					side: DoubleSide,
					toneMapped: false,
				}),
			);
			mesh.position.set(...at);
			if (turn) mesh.rotation.set(...turn);
			else mesh.lookAt(0, 0, 0);
			room.add(mesh);
		};
		box(1.5, [0, 4.6, 6], [16, 3.4], null);
		box(3.4, [0, 1.9, 8], [16, 0.7], null);
		box(0.9, [0, -2.2, 7], [16, 2.6], null, light);
		box(2.4, [0, -4.4, 5], [16, 1], null, light);
		[-1.15, -0.25, 0.75, 1.9].forEach((a, i) =>
			box(
				i % 2 ? 5 : 3.2,
				[Math.sin(a) * 7, 0.4, Math.cos(a) * 7],
				[i % 2 ? 0.55 : 1.1, 12],
				[0, a + Math.PI, 0.32],
			),
		);
		box(3, [0, 7, 0], [9, 6], [Math.PI / 2, 0, 0]);
		box(4, [-7, 1, -1], [2, 9], [0, Math.PI / 2, 0]);
		box(4, [7, 1, -1], [2, 9], [0, -Math.PI / 2, 0]);
		box(1.6, [0, 2, -7], [12, 6], [0, 0, 0], mid);
		const maker = new PMREMGenerator(gl);
		const {texture} = maker.fromScene(room, 0, 0.1, 100);
		studios.set(tone, texture);
		return texture;
	};

	const set = (tone: Tone) => {
		const scene = new Scene();
		const sun = new DirectionalLight('#ffffff', 0.9);
		sun.position.set(-3, 6, 7);
		const lamp = new PointLight(look[tone].light, 6);
		lamp.position.set(3.5, 3.5, 6);
		scene.add(new AmbientLight('#ffffff', 0.25), sun, lamp);
		const shoot = (
			width: number,
			height: number,
			view: View,
			turn: number,
			bass: number,
		) => {
			sun.intensity = 0.9 + bass * 1.3;
			lamp.intensity = 6 + bass * 22;
			// Made again if the phone threw the graphics memory away
			scene.environment = studio(tone);
			scene.environmentRotation.set(0, turn, 0);
			gl.setSize(Math.round(width * scale), Math.round(height * scale), false);
			camera.fov = view.fov;
			camera.aspect = width / height;
			camera.position.set(...view.position);
			camera.lookAt(...view.target);
			camera.updateProjectionMatrix();
			gl.render(scene, camera);
			return canvas;
		};
		return {scene, shoot};
	};

	// ---------- one number on its stage ----------
	const makeHero = (place: Place) => {
		const tone = TONE[place];
		const {scene, shoot} = set(tone);
		const cap = place === 1 ? 3.15 : 3.5;
		const geometry = letterGeometry(String(place), cap, 0.85);
		const stage = new Group();
		const add = (g: BufferGeometry, m: Material, y: number, flat = false) => {
			const mesh = new Mesh(g, m);
			mesh.position.y = y;
			if (flat) mesh.rotation.x = -Math.PI / 2;
			stage.add(mesh);
			return mesh;
		};
		add(
			new CylinderGeometry(R, R + 0.12, 0.42, 96, 1, true),
			new MeshStandardMaterial({
				color: '#1a1a21',
				metalness: 0.95,
				roughness: 0.28,
			}),
			-0.21,
		);
		add(
			new CircleGeometry(R, 96),
			new MeshBasicMaterial({
				color: '#0c0c12',
				transparent: true,
				opacity: 0.74,
			}),
			-0.005,
			true,
		);
		const shade = new MeshBasicMaterial({
			map: shadowTexture(),
			transparent: true,
			depthWrite: false,
		});
		add(new PlaneGeometry(place === 1 ? 2.4 : 3.3, 2), shade, 0.006, true);
		add(new TorusGeometry(R, 0.055, 16, 128), metal(tone), 0, true);
		const {mid} = look[tone];
		add(
			new TorusGeometry(R + 0.085, 0.03, 12, 128),
			new MeshBasicMaterial({color: mid, toneMapped: false}),
			-0.27,
			true,
		);
		const glow = new MeshBasicMaterial({
			color: mid,
			toneMapped: false,
			transparent: true,
			depthWrite: false,
		});
		add(new TorusGeometry(R + 0.09, 0.085, 12, 128), glow, -0.27, true);

		// the number, and the same number upside down under the mirror floor
		const [up, down] = [[], [new Plane(new Vector3(0, 1, 0), 0.4)]].map(
			(clip) => {
				const lift = new Group();
				const body = new Group();
				body.add(new Mesh(geometry, metal(tone, clip)));
				lift.add(body);
				scene.add(lift);
				return {lift, body};
			},
		);
		down.lift.scale.y = -1;
		const hat = place === 1 ? crown(look.red) : null;
		if (hat) up.body.add(hat);
		scene.add(stage);

		return (frame: number, bass: number) => {
			const hit = slam(frame, LAND);
			const hang = 2.1 + ease(frame, 0, LAND, 0.9, 0);
			const y = hit < 1 ? (1 - hit) * hang : (hit - 1) * 0.9;
			const squash = 1 - 0.09 * decay(frame, LAND, 14);
			const drift = Math.min(1, Math.max(0, (frame - LAND) / 270));
			const spin =
				ease(frame, 0, LAND + 4, -Math.PI * 1.1, -0.2) + drift * 0.42;
			for (const {body} of [up, down]) {
				body.rotation.y = spin;
				body.scale.set(2 - squash, squash, 2 - squash);
			}
			up.lift.position.y = y + 0.01;
			down.lift.position.y = -y - 0.02;
			shade.opacity = 0.9 * Math.min(1, Math.max(0, 1 - y / 1.6));
			glow.opacity = 0.18 + bass * 0.4;
			if (hat) {
				const on = slam(frame, LAND * 2);
				hat.visible = on > 0;
				hat.position.set(cap * 0.115, cap + (1 - on) * 2.4, 0);
				hat.rotation.set(0.16, spin * -0.5, -0.12 + (1 - on) * 0.7);
				hat.scale.setScalar(0.86);
			}
			const far = place === 1 ? 5.5 : 2.6;
			return shoot(
				1080,
				1200,
				{
					fov: 28,
					position: [
						Math.sin(frame / 90) * 0.5,
						2.7 + (1 - hit) * 0.8,
						12.3 + (1 - hit) * far - drift * 0.55,
					],
					target: [0, place === 1 ? 2.0 : 1.72, 0],
				},
				ease(frame, LAND - 10, 70, -1.5, 0.15) + frame * 0.005,
				bass,
			);
		};
	};
	const heroes = new Map<Place, ReturnType<typeof makeHero>>();

	// ---------- TOP, 3, 2, 1 ----------
	const makeCountdown = () => {
		const {scene, shoot} = set('chrome');
		const parts = (
			[
				['TOP', 'chrome', 1.95, 0, 0.75, 3],
				['3', 'bronze', 2.2, -1.6, -1.9, 30],
				['2', 'silver', 2.2, 0.05, -1.9, 60],
				['1', 'gold', 2.2, 1.6, -1.9, 90],
			] as [string, Tone, number, number, number, number][]
		).map(([text, tone, cap, x, y, at]) => {
			const mesh = new Mesh(letterGeometry(text, cap, 0.7), metal(tone));
			scene.add(mesh);
			return {mesh, x, y, at};
		});
		return (frame: number, bass: number) => {
			for (const {mesh, x, y, at} of parts) {
				const s = slam(frame, at);
				mesh.visible = s > 0;
				mesh.position.set(x, y, (1 - s) * 9);
				mesh.rotation.set(
					(1 - s) * -0.9,
					(1 - s) * 1.1 - 0.12 + ease(frame, at, 60, 0, 0.12),
					0,
				);
			}
			return shoot(
				1080,
				1500,
				{
					fov: 32,
					position: [Math.sin(frame / 40) * 0.35, 0.2, 14.2 - frame * 0.008],
					target: [0, 0, 0],
				},
				-1.2 + frame * 0.022,
				bass,
			);
		};
	};
	let countdown: ReturnType<typeof makeCountdown> | null = null;

	// ---------- the podium ----------
	type Step = {place: Place; x: number; height: number; at: number};
	const view = (frame: number): View => {
		const back = ease(frame, 0, 120);
		return {
			fov: 25,
			position: [
				0,
				1.4 + back * 1.6,
				10 + back * 8.6 - Math.max(0, frame - 120) * 0.0022,
			],
			target: [0, 2.0 + back * 0.62, 0],
		};
	};
	const makePodium = (steps: Step[]) => {
		const {scene, shoot} = set('gold');
		const dark = new MeshStandardMaterial({
			color: '#14141b',
			metalness: 0.85,
			roughness: 0.3,
		});
		const put = (
			to: Group | Scene,
			geometry: BufferGeometry,
			material: Material,
			x: number,
			y: number,
			z: number,
		) => {
			const mesh = new Mesh(geometry, material);
			mesh.position.set(x, y, z);
			to.add(mesh);
		};
		// deep enough to hide the steps until they rise
		put(scene, new BoxGeometry(6.5, 2, 2), dark, 0, -1, 0);
		put(
			scene,
			new BoxGeometry(6.5, 0.05, 0.03),
			new MeshBasicMaterial({color: look.red, toneMapped: false}),
			0,
			-0.3,
			1.01,
		);
		const blocks = steps.map((step) => {
			const {place, height} = step;
			const block = new Group();
			const shiny = metal(TONE[place]);
			const trim = height - 0.17;
			put(block, new BoxGeometry(1.92, trim, 1.44), dark, 0, trim / 2, 0);
			put(
				block,
				new RoundedBoxGeometry(1.98, 0.17, 1.5, 4, 0.05),
				shiny,
				0,
				height - 0.085,
				0,
			);
			for (const side of [-1, 1])
				put(
					block,
					new BoxGeometry(0.055, trim, 0.055),
					shiny,
					side * 0.945,
					trim / 2,
					0.73,
				);
			put(
				block,
				letterGeometry(String(place), place === 1 ? 1.3 : 1.1, 0.2),
				shiny,
				0,
				height - (place === 1 ? 1.72 : 1.48),
				0.83,
			);
			const hat = place === 1 ? crown(look.red) : null;
			if (hat) {
				hat.scale.setScalar(0.46);
				block.add(hat);
			}
			scene.add(block);
			return {step, block, hat};
		});
		return (frame: number, bass: number) => {
			for (const {step, block, hat} of blocks) {
				const up = slam(frame, step.at);
				block.visible = up > 0;
				block.position.set(
					step.x,
					(up < 1 ? up - 1 : (up - 1) * 0.06) * (step.height + 0.4),
					0,
				);
				if (!hat) continue;
				hat.visible = frame > step.at + 8;
				hat.position.set(
					0,
					step.height + 0.98 + (1 - slam(frame, step.at + 15)) * 2,
					0.1,
				);
				hat.rotation.set(0.14, frame * 0.012, 0);
			}
			return shoot(1080, 1290, view(frame), -0.9 + frame * 0.007, bass);
		};
	};
	let podium: ReturnType<typeof makePodium> | null = null;

	return {
		hero: (place: Place, frame: number, bass: number) => {
			const known = heroes.get(place) ?? makeHero(place);
			heroes.set(place, known);
			return known(frame, bass);
		},
		countdown: (frame: number, bass: number) => {
			countdown = countdown ?? makeCountdown();
			return countdown(frame, bass);
		},
		podium: (steps: Step[], frame: number, bass: number) => {
			podium = podium ?? makePodium(steps);
			return podium(frame, bass);
		},
		// where a point of the podium lands on its 1080 x 1290 picture
		project: (frame: number) => projector(view(frame), 1080, 1290),
		lost: () => gl.getContext().isContextLost(),
		close: () => {
			gl.dispose();
			gl.forceContextLoss();
		},
	};
};
