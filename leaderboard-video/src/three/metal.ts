import {
	BufferGeometry,
	ExtrudeGeometry,
	Float32BufferAttribute,
	PerspectiveCamera,
	Vector3,
} from 'three';
import {Font, FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import type {Tone} from '../data/rankingData';
import letters from './barlow-digits.json';

type Surface = {color: string; roughness: number; envMapIntensity: number};
export const METAL: Record<Tone, Surface> = {
	crimson: {color: '#D3101F', roughness: 0.2, envMapIntensity: 1.5},
	bronze: {color: '#D98445', roughness: 0.16, envMapIntensity: 1.15},
	silver: {color: '#DDE3EC', roughness: 0.12, envMapIntensity: 1.1},
	gold: {color: '#FFC31F', roughness: 0.13, envMapIntensity: 1.1},
	chrome: {color: '#F3F5F8', roughness: 0.1, envMapIntensity: 1.1},
};

// A flat face mirrors one single spot of the studio and looks like plastic. Leaning the normals outwards,
// as on a slightly domed medal, spreads the whole studio over it.
const dome = (geometry: BufferGeometry, cap: number) => {
	const at = geometry.getAttribute('position');
	const normal = geometry.getAttribute('normal');
	const lean = new Vector3();
	for (let i = 0; i < at.count; i++) {
		if (Math.abs(normal.getZ(i)) < 0.98) continue;
		lean
			.set(
				(at.getX(i) / cap) * 0.42,
				(at.getY(i) / cap - 0.5) * 0.95,
				Math.sign(normal.getZ(i)),
			)
			.normalize();
		normal.setXYZ(i, lean.x, lean.y, lean.z);
	}
};

let font: Font | null = null;
const cache = new Map<string, ExtrudeGeometry>();

// Barlow Condensed Black Italic (only the letters of TOP 321) as a bevelled solid.
// `cap` is the height of the letters. It stands on y = 0, centred on x and z.
export const letterGeometry = (text: string, cap: number, depth: number) => {
	const key = `${text}|${cap}|${depth}`;
	const known = cache.get(key);
	if (known) return known;
	font = font ?? new FontLoader().parse(letters as never);
	const bevel = cap * 0.022;
	const geometry = new ExtrudeGeometry(font.generateShapes(text, cap / 0.7), {
		depth,
		bevelEnabled: true,
		bevelThickness: bevel * 1.5,
		bevelSize: bevel,
		bevelOffset: -bevel * 0.35,
		bevelSegments: 5,
		curveSegments: 14,
	});
	geometry.computeBoundingBox();
	const box = geometry.boundingBox;
	if (box)
		geometry.translate(
			-(box.min.x + box.max.x) / 2,
			-box.min.y,
			-(box.min.z + box.max.z) / 2,
		);
	dome(geometry, cap);
	cache.set(key, geometry);
	return geometry;
};

export const CROWN = {points: 7, low: 0.34, high: 0.98, flare: 0.3};
export const crownPoint = (turn: number) => {
	const saw = Math.abs(((turn * CROWN.points) % 1) * 2 - 1); // 1 on a point, 0 between two
	return CROWN.low + (CROWN.high - CROWN.low) * saw ** 1.25;
};

// The wall of the crown: a flared ring with a zigzag top and some thickness. Radius 1 at the bottom.
export const crownGeometry = () => {
	const steps = CROWN.points * 28;
	const position: number[] = [];
	const index: number[] = [];
	const thick = 0.07;
	for (let i = 0; i <= steps; i++) {
		const turn = i / steps;
		const a = turn * Math.PI * 2;
		const top = crownPoint(turn);
		const corner = (r: number, y: number) =>
			position.push(Math.sin(a) * r, y, Math.cos(a) * r);
		const wide = 1 + CROWN.flare * top;
		corner(1, 0);
		corner(wide, top);
		corner(wide, top);
		corner(wide - thick, top);
		corner(wide - thick, top);
		corner(1 - thick, 0);
	}
	for (let i = 0; i < steps; i++)
		for (let side = 0; side < 6; side += 2) {
			const p = i * 6 + side;
			index.push(p, p + 6, p + 1, p + 1, p + 6, p + 7);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
};

export type View = {
	fov: number;
	position: [number, number, number];
	target: [number, number, number];
};

// Where a point of the 3D world lands on the picture, so labels can sit on 3D things
export const projector = (view: View, width: number, height: number) => {
	const camera = new PerspectiveCamera(view.fov, width / height, 0.1, 100);
	camera.position.set(...view.position);
	camera.lookAt(...view.target);
	camera.updateMatrixWorld();
	return (x: number, y: number, z: number) => {
		const point = new Vector3(x, y, z);
		const away = point.distanceTo(camera.position);
		point.project(camera);
		return {
			x: ((point.x + 1) / 2) * width,
			y: ((1 - point.y) / 2) * height,
			// px for one unit of the world at that point
			unit: height / (2 * away * Math.tan((view.fov * Math.PI) / 360)),
		};
	};
};
