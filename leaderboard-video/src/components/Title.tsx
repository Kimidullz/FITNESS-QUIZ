import React, {useId} from 'react';
import {BRAND, TONES, type Tone} from '../data/rankingData';
import {DISPLAY, fitTitle, widthAt1000} from '../lib/fonts';

// A title cut out of metal: a dark side for depth, a face with a hard horizon, a thin light edge and one moving reflection.
// `sweep` goes from 0 to 1. x is the left edge, the middle or the right edge, y is the line the letters stand on.
export const Title: React.FC<{
	readonly text: string;
	readonly x: number;
	readonly y: number;
	readonly size: number;
	readonly max?: number;
	readonly tone?: Tone;
	readonly align?: 'left' | 'center' | 'right';
	readonly depth?: number;
	readonly sweep?: number;
}> = ({
	text,
	x,
	y,
	size,
	max = 980,
	tone = 'chrome',
	align = 'center',
	depth = 9,
	sweep = 0,
}) => {
	const id = useId().replace(/:/g, '');
	const fitted = fitTitle(text, max, size);
	const width = (widthAt1000(text) * fitted) / 1000;
	const left =
		align === 'left' ? x : align === 'right' ? x - width : x - width / 2;
	const {dark, mid, light} = TONES[tone];
	const face =
		tone === 'chrome'
			? [BRAND.white, BRAND.white, '#AEB4BF', '#F4F6F9']
			: [light, mid, dark, mid];
	const cap = fitted * 0.7;
	const type = {
		fontFamily: DISPLAY,
		fontStyle: 'italic',
		fontWeight: 900,
		fontSize: fitted,
	} as const;
	return (
		<svg
			width={1080}
			height={1920}
			style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}
		>
			<defs>
				<linearGradient
					id={`${id}f`}
					gradientUnits="userSpaceOnUse"
					x1={0}
					y1={y - cap}
					x2={0}
					y2={y}
				>
					<stop offset="0" stopColor={face[0]} />
					<stop offset=".5" stopColor={face[1]} />
					<stop offset=".54" stopColor={face[2]} />
					<stop offset="1" stopColor={face[3]} />
				</linearGradient>
				<linearGradient
					id={`${id}s`}
					gradientUnits="userSpaceOnUse"
					x1={left - 300 + (width + 340) * sweep}
					y1={y - cap}
					x2={left - 40 + (width + 340) * sweep}
					y2={y - cap * 0.55}
				>
					<stop offset="0" stopColor="#fff" stopOpacity={0} />
					<stop
						offset=".5"
						stopColor="#fff"
						stopOpacity={tone === 'chrome' ? 0.95 : 0.85}
					/>
					<stop offset="1" stopColor="#fff" stopOpacity={0} />
				</linearGradient>
			</defs>
			{new Array(depth).fill(0).map((_, i) => (
				<text
					key={i}
					x={left + (depth - i) * 0.55}
					y={y + (depth - i)}
					style={type}
					fill={i === 0 ? '#000' : tone === 'chrome' ? '#5E0710' : dark}
				>
					{text}
				</text>
			))}
			<text
				x={left}
				y={y}
				style={type}
				fill={`url(#${id}f)`}
				stroke={light}
				strokeWidth={fitted * 0.008}
			>
				{text}
			</text>
			{sweep > 0 && sweep < 1 ? (
				<text x={left} y={y} style={type} fill={`url(#${id}s)`}>
					{text}
				</text>
			) : null}
		</svg>
	);
};

// Plain numbers for reading: solid, no effects
export const Stat: React.FC<{
	readonly text: string;
	readonly x: number;
	readonly y: number;
	readonly size: number;
	readonly color?: string;
	readonly align?: 'left' | 'center' | 'right';
}> = ({text, x, y, size, color = BRAND.white, align = 'left'}) => (
	<div
		style={{
			position: 'absolute',
			left: x,
			top: y - size * 0.7,
			transform:
				align === 'left'
					? undefined
					: `translateX(${align === 'right' ? -100 : -50}%)`,
			fontFamily: DISPLAY,
			fontStyle: 'italic',
			fontWeight: 900,
			fontSize: size,
			lineHeight: 0.7,
			height: size * 0.7,
			whiteSpace: 'nowrap',
			color,
		}}
	>
		<span style={{position: 'relative', top: '-0.005em'}}>{text}</span>
	</div>
);

// A crimson tab with slanted ends
export const Tab: React.FC<{
	readonly text: string;
	readonly y: number;
	readonly size: number;
	readonly open: number;
}> = ({text, y, size, open}) => {
	const width = (widthAt1000(text) * size) / 1000 + size * 1.25;
	const height = size * 1.2;
	const slant = height * 0.22;
	const shape = (inset: number) =>
		`${slant + inset},0 ${width + inset},0 ${width - slant + inset},${height} ${inset},${height}`;
	return (
		<svg
			width={1080}
			height={height + 20}
			style={{
				position: 'absolute',
				left: 0,
				top: y,
				overflow: 'visible',
				transform: `scaleX(${open})`,
			}}
		>
			<defs>
				<linearGradient id="tab" x1="0" x2="1" y1="0" y2="1">
					<stop offset="0" stopColor="#A60E19" />
					<stop offset=".5" stopColor="#F2303D" />
					<stop offset="1" stopColor="#B0101C" />
				</linearGradient>
			</defs>
			<g transform={`translate(${540 - width / 2} 0)`}>
				<polygon
					points={shape(9)}
					fill="rgba(0,0,0,.5)"
					transform="translate(0 12)"
				/>
				<polygon points={shape(0)} fill="url(#tab)" />
				<line x1={slant} x2={width} y1={0.5} y2={0.5} stroke="#FF9AA0" />
				{[-1, 1].map((side) => {
					const at = side < 0 ? -20 : width + 8;
					return (
						<polygon
							key={side}
							points={`${slant + at},0 ${slant + at + 11},0 ${at + 11},${height} ${at},${height}`}
							fill="#fff"
							transform={side > 0 ? `translate(${-slant} 0)` : undefined}
						/>
					);
				})}
				<text
					x={width / 2}
					y={height * 0.5 + size * 0.35}
					textAnchor="middle"
					fill="#fff"
					style={{
						fontFamily: DISPLAY,
						fontStyle: 'italic',
						fontWeight: 900,
						fontSize: size,
					}}
				>
					{text}
				</text>
			</g>
		</svg>
	);
};
