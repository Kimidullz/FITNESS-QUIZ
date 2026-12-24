import {Trail} from '@remotion/motion-blur';
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Glass} from '../components/Glass';
import {Stat, Title} from '../components/Title';
import {BRAND, minus, topTen, type Member} from '../data/rankingData';
import {fitTitle, LABEL} from '../lib/fonts';
import {away, clamp01, decay, ease, slam, zoomIn} from '../lib/motion';
import {BEAT} from '../timeline';

const TOP = 486;
const GAP = 14;
const height = Math.min(172, (1786 - TOP) / topTen.length - GAP);

// The lowest place comes first, one card on every beat, so they climb up to number 4
const beatOf = (index: number) => BEAT * (topTen.length - index);
const allIn = beatOf(0) + BEAT;

const Card: React.FC<{readonly member: Member; readonly index: number}> = ({member, index}) => {
	const frame = useCurrentFrame();
	const at = beatOf(index);
	const s = slam(frame, at);
	if (s === 0) return null;
	const side = index % 2 ? 1 : -1;
	const heat = decay(frame, at, 26);
	const count = ease(frame, at, 26);
	const y = TOP + index * (height + GAP);
	const wave = ease(frame, allIn + (topTen.length - index) * 4, 40); // one more light from bottom to top once everyone is in
	const kg = Math.min(118, height * 0.68);
	const pct = kg * 0.58;
	const amount = 676; // both numbers start on one line, so the tail of "kg" never touches the %
	const space = height - kg * 0.7 - pct * 0.7;
	const kgLine = y + space * 0.36 + kg * 0.7;
	const badge = 168;
	const slant = 34;
	return (
		<AbsoluteFill
			style={{
				transform: `translateX(${away(s, side * 1150, 30)}px) rotate(${s < 1 ? (1 - s) * side * 5 : 0}deg)`,
				transformOrigin: `540px ${y + height / 2}px`,
			}}
		>
			<Glass
				x={50}
				y={y}
				width={980}
				height={height}
				tone="crimson"
				heat={heat}
				sweep={frame < allIn ? ease(frame, at + 3, 34) : wave}
			>
				<svg
					width={badge + 10}
					height={height}
					style={{position: 'absolute', left: 0, top: 0}}
				>
					<defs>
						<linearGradient id={`badge${index}`} x1="0" x2="0" y1="0" y2="1">
							<stop offset="0" stopColor="#FF4A56" />
							<stop offset=".5" stopColor={BRAND.crimson} />
							<stop offset="1" stopColor="#8A0B15" />
						</linearGradient>
					</defs>
					<polygon
						points={`0,0 ${badge},0 ${badge - slant},${height} 0,${height}`}
						fill={`url(#badge${index})`}
					/>
					<line
						x1={badge}
						x2={badge - slant}
						y1={0}
						y2={height}
						stroke="#FF9AA0"
						strokeWidth={2}
					/>
				</svg>
			</Glass>
			<Stat
				text={String(member.rank)}
				x={50 + (badge - slant / 2) / 2 - 4}
				y={y + height / 2 + 43}
				size={122}
				align="center"
			/>
			<div
				style={{
					position: 'absolute',
					left: 256,
					top: y,
					height,
					width: 400,
					display: 'flex',
					alignItems: 'center',
					fontFamily: LABEL,
					fontWeight: 700,
					fontSize: 70,
					letterSpacing: '-0.02em',
					color: BRAND.white,
					whiteSpace: 'nowrap',
				}}
			>
				{member.name}
			</div>
			<Stat
				text={`${minus(member.kg * count)} kg`}
				x={amount}
				y={kgLine}
				size={kg}
			/>
			<Stat
				text={`${minus(member.pct * count)}%`}
				x={amount}
				y={kgLine + space * 0.28 + pct * 0.7}
				size={pct}
				color={BRAND.blush}
			/>
		</AbsoluteFill>
	);
};

const Header: React.FC = () => {
	const frame = useCurrentFrame();
	const a = slam(frame, 8);
	const b = slam(frame, 15);
	const size = fitTitle('TOP 10', 900, 330);
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{transform: `translateX(${away(a, -1000)}px)`}}>
				<Title
					text="TOP"
					x={54}
					y={436}
					size={size}
					align="left"
					depth={12}
					sweep={ease(frame, 24, 50)}
				/>
			</AbsoluteFill>
			{b > 0 ? (
				<AbsoluteFill
					style={{
						transform: `scale(${zoomIn(b, 3.4)})`,
						transformOrigin: '720px 320px',
						opacity: clamp01(b * 2),
					}}
				>
					<Title
						text="10"
						x={590}
						y={436}
						size={size}
						align="left"
						tone="crimson"
						depth={12}
						sweep={ease(frame, 34, 50)}
					/>
				</AbsoluteFill>
			) : null}
		</AbsoluteFill>
	);
};

export const Scene2Top10: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Header />
			{topTen.map((member, index) => {
				const since = frame - beatOf(index);
				if (since < -8) return null;
				const card = <Card member={member} index={index} />;
				return since < 12 ? (
					<Trail
						key={member.name}
						layers={5}
						lagInFrames={0.7}
						trailOpacity={0.42}
					>
						{card}
					</Trail>
				) : (
					<AbsoluteFill key={member.name}>{card}</AbsoluteFill>
				);
			})}
		</AbsoluteFill>
	);
};
