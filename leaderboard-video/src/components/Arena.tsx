import {noise2D} from '@remotion/noise';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {
	AbsoluteFill,
	interpolateColors,
	random,
	useCurrentFrame,
} from 'remotion';
import {BRAND, TONES, type Tone} from '../data/rankingData';
import {useBass} from '../lib/audio';
import {clamp01, ease, mix} from '../lib/motion';

const W = 1080;
const H = 1920;
const HORIZON = 1130;

// The light in the arena changes with the story: [frame, tone, strength]
const MOOD: [number, Tone, number][] = [
	[0, 'crimson', 1],
	[600, 'crimson', 1.15],
	[720, 'bronze', 1],
	[900, 'silver', 0.95],
	[1080, 'crimson', 0.5],
	[1200, 'crimson', 0.5],
	[1230, 'gold', 1.15],
	[1500, 'gold', 0.8],
];

// Gold light on black turns green, so the light on stage is warmer than the brand gold
const STAGE_GOLD = [255, 156, 34];

const mood = (frame: number) => {
	let i = MOOD.length - 1;
	while (i > 0 && frame < MOOD[i][0]) i--;
	const [at, tone, strength] = MOOD[i];
	const [, before, was] = MOOD[Math.max(0, i - 1)];
	const t = i === 0 ? 1 : clamp01((frame - at) / 12);
	const color = interpolateColors(
		t,
		[0, 1],
		[before, tone].map(
			(k) => `rgb(${(k === 'gold' ? STAGE_GOLD : TONES[k].rgb).join(',')})`,
		),
	);
	const rgb = (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).join(',');
	return {rgb, strength: mix(was, strength, t)};
};

const canvasOf = (
	w: number,
	h: number,
	draw: (g: CanvasRenderingContext2D) => void,
) => {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const g = canvas.getContext('2d');
	if (g) draw(g);
	return canvas;
};

const EMBERS = new Array(90).fill(0).map((_, i) => {
	const depth = random(`depth${i}`) ** 1.6; // 0 far away, 1 right in front of the lens
	return {
		depth,
		x: random(`x${i}`) * (W + 200) - 100,
		y: random(`y${i}`) * (H + 400),
		speed: 0.9 + depth * 5.2,
		seed: `ember${i}`,
	};
});

// The whole arena behind every scene: laser floor, spotlights, stands, haze and embers
export const Arena: React.FC = () => {
	const ref = useRef<HTMLCanvasElement>(null);
	const frame = useCurrentFrame();
	const bass = useBass();

	const art = useMemo(
		() => ({
			// White shapes, tinted later: a soft dot, an out-of-focus disc and one spotlight beam
			dot: canvasOf(128, 128, (g) => {
				const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
				[
					[0, 1],
					[0.2, 0.6],
					[0.5, 0.17],
					[1, 0],
				].forEach(([p, a]) => r.addColorStop(p, `rgba(255,255,255,${a})`));
				g.fillStyle = r;
				g.fillRect(0, 0, 128, 128);
			}),
			disc: canvasOf(128, 128, (g) => {
				const r = g.createRadialGradient(64, 64, 0, 64, 64, 62);
				[
					[0, 0.42],
					[0.78, 0.5],
					[0.9, 0.75],
					[1, 0],
				].forEach(([p, a]) => r.addColorStop(p, `rgba(255,255,255,${a})`));
				g.fillStyle = r;
				g.fillRect(0, 0, 128, 128);
			}),
			beam: canvasOf(300, 900, (g) => {
				for (let x = 0; x < 300; x++) {
					const across = Math.sin((Math.PI * x) / 299) ** 2.1;
					g.fillStyle = `rgba(255,255,255,${(across * 0.6).toFixed(3)})`;
					g.beginPath();
					g.moveTo(150 + (x - 150) * 0.07, 0);
					g.lineTo(150 + (x + 1 - 150) * 0.07, 0);
					g.lineTo(x + 1, 900);
					g.lineTo(x, 900);
					g.fill();
				}
				const fade = g.createLinearGradient(0, 0, 0, 900);
				[
					[0, 1],
					[0.45, 0.42],
					[1, 0],
				].forEach(([p, a]) => fade.addColorStop(p, `rgba(0,0,0,${a})`));
				g.globalCompositeOperation = 'destination-in';
				g.fillStyle = fade;
				g.fillRect(0, 0, 300, 900);
			}),
			// Thousands of small lights in the stands
			crowd: canvasOf(W, 420, (g) => {
				for (let i = 0; i < 1500; i++) {
					const near = random(`near${i}`) ** 1.5;
					const size = 1.4 + random(`size${i}`) * 2.6;
					g.fillStyle = `rgba(255,255,255,${(0.06 + (1 - near) * 0.5 * random(`lit${i}`)).toFixed(3)})`;
					g.beginPath();
					g.arc(random(`cx${i}`) * W, 410 - near * 400, size, 0, 7);
					g.fill();
				}
			}),
			tint: canvasOf(W / 4, H / 4, () => undefined),
		}),
		[],
	);
	const gold = useMemo(() => {
		const dye = (from: HTMLCanvasElement, color: string) =>
			canvasOf(128, 128, (g) => {
				g.drawImage(from, 0, 0);
				g.globalCompositeOperation = 'source-atop';
				g.fillStyle = color;
				g.fillRect(0, 0, 128, 128);
			});
		return {dot: dye(art.dot, '#FFCB4D'), disc: dye(art.disc, BRAND.gold)};
	}, [art]);

	useLayoutEffect(() => {
		const g = ref.current?.getContext('2d', {alpha: false});
		const soft = art.tint.getContext('2d');
		if (!g || !soft) return;
		const {rgb, strength} = mood(frame);
		const tone = (a: number) => `rgba(${rgb},${clamp01(a).toFixed(3)})`;
		const suspense =
			clamp01((frame - 1080) / 20) * (1 - clamp01((frame - 1196) / 10));
		const champion = clamp01((frame - 1226) / 14);

		// Air and floor
		const air = g.createLinearGradient(0, 0, 0, HORIZON);
		air.addColorStop(0, BRAND.obsidian);
		air.addColorStop(0.5, BRAND.obsidian);
		air.addColorStop(
			1,
			`rgb(${rgb
				.split(',')
				.map((c) => Math.round(9 + Number(c) * 0.2 * strength))
				.join(',')})`,
		);
		g.globalCompositeOperation = 'source-over';
		g.globalAlpha = 1;
		g.fillStyle = air;
		g.fillRect(0, 0, W, HORIZON + 1);
		const floor = g.createLinearGradient(0, HORIZON, 0, H);
		floor.addColorStop(
			0,
			`rgb(${rgb
				.split(',')
				.map((c) => Math.round(8 + Number(c) * 0.17 * strength))
				.join(',')})`,
		);
		floor.addColorStop(0.4, BRAND.obsidian);
		floor.addColorStop(1, '#050508');
		g.fillStyle = floor;
		g.fillRect(0, HORIZON, W, H - HORIZON);

		// Soft light is mixed in white on a small canvas, tinted, then laid over the arena
		soft.setTransform(0.25, 0, 0, 0.25, 0, 0);
		soft.globalCompositeOperation = 'source-over';
		soft.globalAlpha = 1;
		soft.clearRect(0, 0, W, H);
		soft.globalCompositeOperation = 'lighter';
		soft.globalAlpha = 0.75 * strength;
		soft.drawImage(art.crowd, 0, HORIZON - 425);
		if (champion > 0) {
			// God rays turning slowly behind the champion
			soft.save();
			soft.filter = 'blur(2.5px)';
			soft.translate(W / 2, 640);
			soft.rotate(frame * 0.0035);
			for (let i = 0; i < 14; i++) {
				soft.rotate((Math.PI * 2) / 14);
				const wide = 0.085 + 0.05 * noise2D('ray', i, frame / 120);
				const ray = soft.createRadialGradient(0, 0, 60, 0, 0, 1500);
				ray.addColorStop(0, `rgba(255,255,255,${0.55 * champion})`);
				ray.addColorStop(
					0.35,
					`rgba(255,255,255,${(0.34 + bass * 0.26) * champion})`,
				);
				ray.addColorStop(1, 'rgba(255,255,255,0)');
				soft.fillStyle = ray;
				soft.globalAlpha = 0.55;
				soft.beginPath();
				soft.moveTo(0, 0);
				soft.lineTo(Math.cos(-wide) * 1600, Math.sin(-wide) * 1600);
				soft.lineTo(Math.cos(wide) * 1600, Math.sin(wide) * 1600);
				soft.fill();
			}
			soft.restore();
		}
		for (let i = 0; i < 7; i++) {
			const side = i - 3;
			const swing =
				noise2D('beam', i * 3.1, frame / (suspense ? 34 : 105)) *
				(0.32 + suspense * 0.25);
			const flare = i % 2 ? bass : bass * 0.45;
			soft.save();
			soft.translate(W / 2 + side * 185, -70);
			soft.rotate(side * -0.05 + swing);
			soft.globalAlpha = clamp01((0.5 + flare * 0.7) * strength);
			soft.drawImage(art.beam, -230, 0, 460, 1880);
			soft.restore();
			soft.globalAlpha = clamp01(0.35 + flare * 0.65);
			const lamp = 130 + flare * 190;
			soft.drawImage(
				art.dot,
				W / 2 + side * 185 - lamp / 2,
				-26 - lamp / 2,
				lamp,
				lamp,
			);
		}
		soft.globalAlpha = clamp01((0.42 + bass * 0.5) * strength);
		soft.drawImage(art.dot, -420, HORIZON - 230, W + 840, 460);
		soft.globalAlpha = (0.1 + bass * 0.16) * strength;
		soft.drawImage(art.dot, W / 2 - 900, 700 - 900, 1800, 1800);
		soft.globalCompositeOperation = 'source-atop';
		soft.globalAlpha = 0.86;
		soft.fillStyle = `rgb(${rgb})`;
		soft.fillRect(0, 0, W, H);
		g.globalCompositeOperation = 'lighter';
		g.drawImage(art.tint, 0, 0, W, H);

		// The laser floor: the lines run at the viewer and light up with the bass
		g.save();
		g.beginPath();
		g.rect(0, HORIZON, W, H - HORIZON);
		g.clip();
		const run = (frame / 30) % 1;
		const laser = (width: number, alpha: number) => {
			g.lineWidth = width;
			const line = g.createLinearGradient(0, HORIZON, 0, H);
			line.addColorStop(0, tone(alpha * 0.35));
			line.addColorStop(0.25, tone(alpha));
			line.addColorStop(1, tone(alpha * 0.45));
			g.strokeStyle = line;
			g.beginPath();
			for (let i = -15; i <= 15; i++) {
				g.moveTo(W / 2 + i * 24, HORIZON);
				g.lineTo(W / 2 + i * 320, H + 60);
			}
			g.stroke();
			for (let i = 0; i < 15; i++) {
				const z = i + 1 - run;
				g.lineWidth = Math.max(0.8, (width * 2.4) / z);
				g.beginPath();
				g.moveTo(0, HORIZON + 1450 / (z * 1.5 + 0.3));
				g.lineTo(W, HORIZON + 1450 / (z * 1.5 + 0.3));
				g.stroke();
			}
		};
		laser(9, 0.05 + bass * 0.12);
		laser(2.2, 0.3 + bass * 0.62);
		g.restore();

		// Embers: small and sharp far away, big and out of focus near the lens
		const rush = 1 + champion * 0.7 + suspense * 1.4;
		for (const e of EMBERS) {
			const blurred = e.depth > 0.62;
			const x =
				e.x + noise2D(`${e.seed}x`, frame / 90, 0) * (40 + e.depth * 130);
			const fall = champion && frame < 1500 && !blurred ? -1.6 : 1;
			const y =
				((((e.y - frame * e.speed * rush * fall) % (H + 400)) + H + 400) %
					(H + 400)) -
				200;
			const size = blurred ? 34 + (e.depth - 0.62) * 210 : 9 + e.depth * 30;
			const glint = 0.55 + 0.45 * noise2D(`${e.seed}g`, frame / 22, 4);
			g.globalAlpha = clamp01(
				(blurred ? 0.17 : 0.85) * glint * (0.65 + bass * 0.35),
			);
			g.drawImage(
				blurred ? gold.disc : gold.dot,
				x - size / 2,
				y - size / 2,
				size,
				size,
			);
		}
		g.globalCompositeOperation = 'source-over';
		g.globalAlpha = 1;

		const edge = g.createRadialGradient(
			W / 2,
			H * 0.46,
			420,
			W / 2,
			H * 0.46,
			1230,
		);
		edge.addColorStop(0, 'rgba(5,5,8,0)');
		edge.addColorStop(1, 'rgba(5,5,8,.82)');
		g.fillStyle = edge;
		g.fillRect(0, 0, W, H);
	}, [art, bass, frame, gold]);

	const zoom = 1.05 - 0.02 * ease(frame % 600, 0, 600);
	return (
		<AbsoluteFill style={{transform: `scale(${zoom})`}}>
			<canvas
				ref={ref}
				width={W}
				height={H}
				style={{width: '100%', height: '100%'}}
			/>
		</AbsoluteFill>
	);
};
