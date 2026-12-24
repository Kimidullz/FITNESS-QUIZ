import React from 'react';
import {BRAND, TONES, type Tone} from '../data/rankingData';
import {clamp01} from '../lib/motion';

// Dark glass: a light edge of 1px on top, a soft reflection, and a tint of the scene light at the bottom.
// `heat` (0 to 1) lights it up on a hit, `sweep` (0 to 1) runs a band of light across.
export const Glass: React.FC<{
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
	readonly tone: Tone;
	readonly heat?: number;
	readonly sweep?: number;
	readonly radius?: number;
	readonly children?: React.ReactNode;
}> = ({
	x,
	y,
	width,
	height,
	tone,
	heat = 0,
	sweep = 0,
	radius = 26,
	children,
}) => {
	const [r, g, b] = TONES[tone].rgb;
	const tint = (a: number) => `rgba(${r},${g},${b},${a})`;
	const {light} = TONES[tone];
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				width,
				height,
				borderRadius: radius,
				background: `radial-gradient(120% 90% at 50% 118%, ${tint(0.34 + heat * 0.4)} 0%, ${tint(0)} 62%), linear-gradient(180deg, rgba(255,255,255,.085) 0%, rgba(255,255,255,.02) 46%, rgba(255,255,255,0) 47%), ${BRAND.glass}`,
				border: `1px solid ${tint(0.38 + heat * 0.6)}`,
				boxShadow: `0 30px 60px rgba(0,0,0,.55), 0 0 ${24 + heat * 60}px ${tint(0.16 + heat * 0.5)}`,
			}}
		>
			<div
				style={{
					position: 'absolute',
					left: radius,
					right: radius,
					top: -1,
					height: 1,
					background: `linear-gradient(90deg, rgba(255,255,255,0), ${light} 22%, ${BRAND.white} 50%, ${light} 78%, rgba(255,255,255,0))`,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: '12%',
					right: '12%',
					top: 0,
					height: 20,
					background: `radial-gradient(50% 100% at 50% 0%, ${tint(0.75 + heat * 0.25)}, ${tint(0)})`,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					borderRadius: radius,
					overflow: 'hidden',
				}}
			>
				{children}
				{sweep > 0 && sweep < 1 ? (
					<div
						style={{
							position: 'absolute',
							top: -20,
							bottom: -20,
							width: 240,
							left: -260 + (width + 280) * clamp01(sweep),
							transform: 'skewX(-18deg)',
							background:
								'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.3), rgba(255,255,255,0))',
						}}
					/>
				) : null}
			</div>
		</div>
	);
};
