import {CameraMotionBlur} from '@remotion/motion-blur';
import {noise2D} from '@remotion/noise';
import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {BRAND} from '../data/rankingData';
import {useBass} from '../lib/audio';
import {clamp01, decay, ease, slam, zoomIn} from '../lib/motion';
import {CUTS, IMPACTS} from '../timeline';

// A camera on a shoulder: always moving a little, and it shakes when an impact and a bass hit fall together
export const Camera: React.FC<{
	readonly children: React.ReactNode;
	readonly still?: number;
}> = ({children, still = 1}) => {
	const frame = useCurrentFrame();
	const bass = useBass();
	const hit =
		IMPACTS.reduce(
			(sum, [at, power]) => Math.max(sum, power * decay(frame, at, 24)),
			0,
		) *
		(0.35 + 0.65 * bass);
	const jolt = (seed: string, speed: number) => noise2D(seed, frame * speed, 0);
	const x =
		(noise2D('hand-x', frame / 75, 0) * 7 + jolt('jolt-x', 0.42) * hit * 34) *
		still;
	const y =
		(noise2D('hand-y', frame / 62, 0) * 9 + jolt('jolt-y', 0.47) * hit * 42) *
		still;
	const turn =
		(noise2D('hand-r', frame / 95, 0) * 0.22 +
			jolt('jolt-r', 0.36) * hit * 1.1) *
		still;
	return (
		<AbsoluteFill
			style={{
				transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${1.012 + hit * 0.028 * still})`,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

// Every scene flies in from behind the camera and whips out through it
export const Whip: React.FC<{
	readonly frames: number;
	readonly first?: boolean;
	readonly last?: boolean;
	readonly children: React.ReactNode;
}> = ({frames, first, last, children}) => {
	const frame = useCurrentFrame();
	const arrive = first ? 1 : slam(frame, 7);
	const leave = last ? 0 : ease(frame, frames - 9, 9) ** 2;
	const scale = zoomIn(arrive, 0.62) + leave * 1.5;
	const blur = (first ? 0 : (1 - clamp01(frame / 6)) * 14) + leave * 20;
	return (
		<AbsoluteFill
			style={{
				transform: `scale(${scale})`,
				opacity: (first ? 1 : clamp01((frame + 1) / 3)) * (1 - leave),
				filter: blur > 0.4 ? `blur(${blur}px)` : undefined,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

const Streaks: React.FC<{readonly at: number}> = ({at}) => {
	const frame = useCurrentFrame();
	const go = ease(frame, at - 9, 20);
	return (
		<AbsoluteFill>
			<svg viewBox="-540 -960 1080 1920" width="100%" height="100%">
				{new Array(34).fill(0).map((_, i) => {
					const angle = (i / 34) * 360 + random(`turn${i}`) * 9;
					const start = 130 + random(`start${i}`) * 260 + go * 900;
					return (
						<line
							key={angle}
							x1={start}
							x2={start + 90 + random(`long${i}`) * 420 * go}
							y1={0}
							y2={0}
							transform={`rotate(${angle})`}
							stroke={i % 3 ? BRAND.white : BRAND.crimson}
							strokeWidth={2 + random(`fat${i}`) * 5}
							strokeLinecap="round"
							opacity={0.55 * (1 - go)}
						/>
					);
				})}
			</svg>
		</AbsoluteFill>
	);
};

// Speed lines with real motion blur plus a short burst of light on every cut
export const Transitions: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<>
			{CUTS.map(([at, power]) => {
				if (frame < at - 9 || frame > at + 14) return null;
				const light =
					frame < at ? ease(frame, at - 6, 6) * 0.5 : decay(frame, at, 9);
				return (
					<AbsoluteFill key={at}>
						<CameraMotionBlur samples={6} shutterAngle={300}>
							<Streaks at={at} />
						</CameraMotionBlur>
						<AbsoluteFill
							style={{
								opacity: light * power,
								background: `radial-gradient(circle at 50% 46%, #FF8088 0%, #F4404C 24%, ${BRAND.crimson} 48%, rgba(225,29,42,0) 78%)`,
								mixBlendMode: 'screen',
							}}
						/>
					</AbsoluteFill>
				);
			})}
		</>
	);
};

// 3% film grain, a new pattern on every second frame
export const Grain: React.FC = () => {
	const ref = useRef<HTMLCanvasElement>(null);
	const step = Math.floor(useCurrentFrame() / 2);
	useLayoutEffect(() => {
		const g = ref.current?.getContext('2d');
		if (!g) return;
		const image = g.createImageData(270, 480);
		let n = Math.floor(random(`grain${step}`) * 2147483646) + 1;
		for (let i = 0; i < image.data.length; i += 4) {
			n = (n * 48271) % 2147483647;
			const v = n & 255;
			image.data[i] = v;
			image.data[i + 1] = v;
			image.data[i + 2] = v;
			image.data[i + 3] = 255;
		}
		g.putImageData(image, 0, 0);
	}, [step]);
	return (
		<AbsoluteFill style={{opacity: 0.03, mixBlendMode: 'screen'}}>
			<canvas
				ref={ref}
				width={270}
				height={480}
				style={{width: '100%', height: '100%'}}
			/>
		</AbsoluteFill>
	);
};
