import {Trail} from '@remotion/motion-blur';
import {noise2D} from '@remotion/noise';
import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Glass} from '../components/Glass';
import {Whip} from '../components/Screen';
import {Stat, Tab, Title} from '../components/Title';
import {
	BRAND,
	champion,
	COPY,
	minus,
	second,
	third,
	TONES,
	type Lang,
	type Member,
	type Tone,
} from '../data/rankingData';
import {useBass} from '../lib/audio';
import {fitTitle, widthAt1000} from '../lib/fonts';
import {away, clamp01, decay, ease, slam, zoomIn} from '../lib/motion';
import {Countdown} from '../three/Countdown';
import {HERO, HeroNumber} from '../three/HeroNumber';
import {BEAT, LAND, PLATE, REVEALS} from '../timeline';

const PANEL = {y: 1230, height: 510};

const Nameplate: React.FC<{readonly member: Member; readonly tone: Tone; readonly label: string}> = ({
	member,
	tone,
	label,
}) => {
	const frame = useCurrentFrame();
	const s = slam(frame, PLATE);
	if (s === 0) return null;
	const heat = decay(frame, PLATE, 30);
	const count = ease(frame, PLATE + 3, 30);
	const pop = 1 + 0.06 * decay(frame, PLATE + 22, 14);
	// The kg leads and is the biggest thing on the plate, the % follows
	const kg = `${minus(member.kg)} kg`;
	const pct = `${minus(member.pct)}%`;
	const big = 236;
	const small = 142;
	const gap = 76;
	const wide =
		(widthAt1000(kg) * big) / 1000 + gap + (widthAt1000(pct) * small) / 1000;
	const shrink = Math.min(1, 884 / wide);
	const left = 540 - (wide * shrink) / 2;
	const split = left + (widthAt1000(kg) * big * shrink) / 1000;
	const line = PANEL.y + PANEL.height - 66;
	return (
		<AbsoluteFill
			style={{
				transform: `translateY(${away(s, 760)}px) scale(${zoomIn(s, 1.25)})`,
				transformOrigin: '50% 78%',
			}}
		>
			<Glass
				x={50}
				y={PANEL.y}
				width={980}
				height={PANEL.height}
				tone={tone}
				radius={36}
				heat={heat}
				sweep={ease(frame, PLATE + 6, 50)}
			/>
			<Title
				text={member.name.toUpperCase()}
				x={540}
				y={PANEL.y + 218}
				size={170}
				max={880}
				depth={7}
				sweep={ease(frame, PLATE + 14, 60)}
			/>
			<AbsoluteFill
				style={{transform: `scale(${pop})`, transformOrigin: `540px ${line}px`}}
			>
				<Stat
					text={`${minus(member.kg * count)} kg`}
					x={left}
					y={line}
					size={big * shrink}
				/>
				<div
					style={{
						position: 'absolute',
						left: split + (gap * shrink) / 2 + 4,
						top: line - big * shrink * 0.68,
						width: 3,
						height: big * shrink * 0.68,
						background: `linear-gradient(180deg, rgba(255,255,255,0), ${TONES[tone].light}, rgba(255,255,255,0))`,
					}}
				/>
				<Stat
					text={`${minus(member.pct * count)}%`}
					x={split + gap * shrink}
					y={line}
					size={small * shrink}
					color={TONES[tone].light}
				/>
			</AbsoluteFill>
			<Tab
				text={label}
				y={PANEL.y - 58}
				size={94}
				open={slam(frame, PLATE + 6)}
			/>
		</AbsoluteFill>
	);
};

// Silver and bronze light that races away from the landing
const Shockwave: React.FC<{readonly tone: Tone; readonly y: number}> = ({tone, y}) => {
	const frame = useCurrentFrame();
	const go = ease(frame, LAND, 40);
	if (frame < LAND || go === 1) return null;
	return (
		<svg
			width={1080}
			height={1920}
			style={{
				position: 'absolute',
				overflow: 'visible',
				mixBlendMode: 'screen',
			}}
		>
			{[0, 0.18].map((late) => {
				const p = clamp01((go - late) / (1 - late));
				return (
					<ellipse
						key={late}
						cx={540}
						cy={y}
						rx={180 + 900 * p}
						ry={44 + 230 * p}
						fill="none"
						stroke={TONES[tone].light}
						strokeWidth={26 * (1 - p) + 1}
						opacity={0.75 * (1 - p)}
					/>
				);
			})}
		</svg>
	);
};

const Reveal: React.FC<{
	readonly member: Member;
	readonly digit: 1 | 2 | 3;
	readonly tone: Tone;
	readonly label: string;
}> = ({member, digit, tone, label}) => {
	const frame = useCurrentFrame();
	const bass = useBass();
	const {rgb} = TONES[tone];
	const land = decay(frame, LAND, 40);
	const plate = <Nameplate member={member} tone={tone} label={label} />;
	return (
		<AbsoluteFill>
			<div
				style={{
					position: 'absolute',
					left: -160,
					top: 60,
					width: 1400,
					height: 1300,
					opacity: 0.34 + 0.4 * bass + 0.5 * land,
					background: `radial-gradient(50% 50% at 50% 55%, rgba(${rgb.join(',')},.62) 0%, rgba(${rgb.join(',')},.2) 45%, rgba(${rgb.join(',')},0) 100%)`,
					mixBlendMode: 'screen',
				}}
			/>
			<Shockwave tone={tone} y={1075} />
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: 130,
					width: HERO.width,
					height: HERO.height,
				}}
			>
				<HeroNumber digit={digit} tone={tone} bass={bass} />
			</div>
			{frame < PLATE + 10 ? (
				<Trail layers={4} lagInFrames={0.7} trailOpacity={0.35}>
					{plate}
				</Trail>
			) : (
				plate
			)}
		</AbsoluteFill>
	);
};

// Who is number 1: the words close in while the light bars fill up
const Suspense: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const frame = useCurrentFrame();
	const bass = useBass();
	const copy = COPY[lang];
	const tension = clamp01(frame / REVEALS.suspense.frames);
	const s = slam(frame, 6);
	const one = slam(frame, BEAT);
	const nerve = tension ** 2 * 11;
	const bars = 12;
	return (
		<AbsoluteFill>
			{[-1, 1].map((side) =>
				new Array(9).fill(0).map((_, i) => {
					// a light runs up both sides, faster and faster
					const run = (tension * tension * 7 + tension * 3) % 1;
					const near =
						1 -
						Math.min(1, Math.abs(((1 - i / 9 - run + 1.5) % 1) - 0.5) * 3.2);
					return (
						<div
							key={`${side}${i}`}
							style={{
								position: 'absolute',
								left: side < 0 ? 34 : 1080 - 34 - 22,
								top: 330 + i * 146,
								width: 22,
								height: 118,
								borderRadius: 11,
								transform: `skewY(${side * 14}deg)`,
								background: `linear-gradient(180deg, ${i % 2 ? BRAND.white : '#FF6A74'}, ${i % 2 ? '#C6CBD4' : BRAND.crimson})`,
								opacity: 0.12 + 0.88 * near,
							}}
						/>
					);
				}),
			)}
			<AbsoluteFill
				style={{
					transform: `translate(${noise2D('nx', frame * 0.4, 0) * nerve}px, ${60 + noise2D('ny', frame * 0.4, 0) * nerve}px) scale(${0.96 + tension * 0.13 + bass * 0.015})`,
				}}
			>
				<AbsoluteFill
					style={{
						transform: `scale(${zoomIn(s, 2.6)})`,
						opacity: clamp01(s * 2),
					}}
				>
					<Title
						text={copy.who}
						x={540}
						y={850}
						size={270}
						max={820}
						depth={11}
						sweep={ease(frame, 14, 50)}
					/>
				</AbsoluteFill>
				{one > 0 ? (
					<AbsoluteFill
						style={{
							transform: `scale(${zoomIn(one, 3)})`,
							opacity: clamp01(one * 2),
						}}
					>
						<Title
							text={copy.one}
							x={540}
							y={1110}
							size={fitTitle(copy.one, 800, 330)}
							tone="gold"
							depth={14}
							sweep={(frame / 46) % 1}
						/>
					</AbsoluteFill>
				) : null}
				<svg width={1080} height={1920} style={{position: 'absolute'}}>
					{new Array(bars).fill(0).map((_, i) => {
						const lit = slam(frame, BEAT + 6 + i * 6.4);
						const x = 132 + i * 68;
						return (
							<g key={i} transform={`translate(${x} 1210)`}>
								<polygon
									points="20,0 66,0 46,92 0,92"
									fill="rgba(255,255,255,.07)"
									stroke="rgba(255,255,255,.2)"
								/>
								<polygon
									points="20,0 66,0 46,92 0,92"
									fill={i % 2 ? BRAND.white : BRAND.crimson}
									opacity={clamp01(lit)}
									transform={`translate(33 46) scale(${0.4 + 0.6 * lit}) translate(-33 -46)`}
								/>
							</g>
						);
					})}
				</svg>
			</AbsoluteFill>
		</AbsoluteFill>
	);
};

const CountdownScene: React.FC = () => {
	const bass = useBass();
	return (
		<div
			style={{
				position: 'absolute',
				left: 0,
				top: 190,
				width: 1080,
				height: 1500,
			}}
		>
			<Countdown bass={bass} />
		</div>
	);
};

export const Scene3Top3Reveal: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const copy = COPY[lang];
	const parts = [
		{...REVEALS.countdown, name: 'Top 3, 2, 1', node: <CountdownScene />},
		{
			...REVEALS.third,
			name: 'Number 3',
			node: (
				<Reveal member={third} digit={3} tone="bronze" label={copy.number(3)} />
			),
		},
		{
			...REVEALS.second,
			name: 'Number 2',
			node: (
				<Reveal
					member={second}
					digit={2}
					tone="silver"
					label={copy.number(2)}
				/>
			),
		},
		{
			...REVEALS.suspense,
			name: 'Who is number 1',
			node: <Suspense lang={lang} />,
		},
		{
			...REVEALS.champion,
			name: 'Champion',
			node: (
				<Reveal member={champion} digit={1} tone="gold" label={copy.champion} />
			),
		},
	];
	return (
		<>
			{parts.map((part) => (
				<Sequence
					key={part.name}
					name={part.name}
					from={part.from}
					durationInFrames={part.frames}
				>
					<Whip frames={part.frames}>{part.node}</Whip>
				</Sequence>
			))}
		</>
	);
};
