import {CameraMotionBlur} from '@remotion/motion-blur';
import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import logo from '../../../checkin/logo.png';
import {Glass} from '../components/Glass';
import {Stat, Tab, Title} from '../components/Title';
import {BRAND, COPY, EVENT, totalKg, type Lang} from '../data/rankingData';
import {useBass} from '../lib/audio';
import {fitTitle, LABEL, widthAt1000} from '../lib/fonts';
import {away, clamp01, decay, ease, mix, slam, zoomIn} from '../lib/motion';
import {BEAT} from '../timeline';

const TITLE_AT = BEAT * 2;
const PANEL_AT = BEAT * 3.5;
const COUNT_FROM = BEAT * 4;
const COUNT_TO = BEAT * 6;

const Emblem: React.FC = () => {
	const frame = useCurrentFrame();
	const s = slam(frame, 6);
	const up = ease(frame, TITLE_AT - 12, 22);
	return (
		<AbsoluteFill>
			<div
				style={{
					position: 'absolute',
					left: 540 - 340,
					top: 330 - 186 * up,
					width: 680,
					height: 420,
					borderRadius: 48,
					transform: `scale(${zoomIn(s, 6) * (1 - 0.18 * up)}) rotate(${(1 - s) * -14}deg)`,
					background:
						'linear-gradient(160deg, #ffffff 0%, #ffffff 55%, #dfe3ea 100%)',
					boxShadow: `0 36px 80px rgba(0,0,0,.6), 0 0 0 3px ${BRAND.crimson}, 0 0 70px rgba(225,29,42,.55)`,
					overflow: 'hidden',
				}}
			>
				<Img
					src={logo}
					style={{
						position: 'absolute',
						left: '6%',
						width: '88%',
						top: '10%',
						height: '80%',
						objectFit: 'contain',
					}}
				/>
				<div
					style={{
						position: 'absolute',
						top: -40,
						bottom: -40,
						width: 170,
						left: -240 + 1160 * ease(frame, 10, 46),
						transform: 'skewX(-20deg)',
						background:
							'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,170,175,.75), rgba(255,255,255,0))',
					}}
				/>
			</div>
		</AbsoluteFill>
	);
};

const Program: React.FC = () => {
	const frame = useCurrentFrame();
	const sweep = ease(frame, TITLE_AT + 16, 60);
	return (
		<AbsoluteFill>
			{EVENT.programLines.map((line, i) => {
				const s = slam(frame, TITLE_AT + i * 5);
				if (s === 0) return null;
				return (
					<AbsoluteFill
						key={line}
						style={{
							transform: `translateX(${away(s, i ? 900 : -900)}px) scale(${zoomIn(s, 1.7)})`,
						}}
					>
						<Title
							text={line}
							x={540}
							y={i ? 965 : 765}
							size={i ? 256 : 262}
							max={960}
							depth={12}
							sweep={sweep}
						/>
					</AbsoluteFill>
				);
			})}
		</AbsoluteFill>
	);
};

// Digits on wheels, like a stadium scoreboard: the last wheel spins fastest and all of them stop together.
// `right` is where the number ends, so "kg" never moves.
const Wheels: React.FC<{
	readonly value: number;
	readonly progress: number;
	readonly right: number;
	readonly y: number;
	readonly size: number;
}> = ({value, progress, right, y, size}) => {
	const cell = size * 0.9;
	const lean = size * 0.2; // room for the slanted letters on both sides
	const wide = (text: string) => (widthAt1000(text) * size) / 1000;
	const digits = value.toFixed(1).split('');
	const wheels = digits.map((digit, i) => {
		const turns = digit === '.' ? 0 : Number(digit) + 10 * (i + 1);
		const left = turns * (1 - progress); // still to go
		const width =
			digit === '.'
				? wide('.')
				: mix(wide(digit), wide('0'), clamp01(left / 3));
		return {digit, turns, left, width};
	});
	const total = wheels.reduce((sum, wheel) => sum + wheel.width, 0);
	return (
		<>
			{wheels.map(({digit, turns, left, width}, i) => {
				const x =
					right -
					total +
					wheels.slice(0, i).reduce((sum, wheel) => sum + wheel.width, 0);
				if (digit === '.')
					return <Stat key="point" text="." x={x} y={y} size={size} />;
				const now = turns - left;
				const speed = clamp01(left / 4);
				const seen = [Math.floor(now), Math.floor(now) + 1].filter(
					(k) => k <= turns,
				);
				return (
					<div
						key={`wheel${turns}`}
						style={{
							position: 'absolute',
							left: x - lean,
							top: y - size * 0.76,
							width: width + lean * 2,
							height: size * 0.8,
							overflow: 'hidden',
						}}
					>
						<div
							style={{
								filter: speed > 0.06 ? `blur(${speed * 4}px)` : undefined,
							}}
						>
							{seen.map((k) => (
								<Stat
									key={k}
									align="center"
									text={String(k % 10)}
									x={lean + width / 2}
									y={size * 0.76 + (now - k) * cell}
									size={size}
								/>
							))}
						</div>
					</div>
				);
			})}
		</>
	);
};

export const Scene1Intro: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const frame = useCurrentFrame();
	const bass = useBass();
	const copy = COPY[lang];
	const panel = slam(frame, PANEL_AT);
	const hit = decay(frame, COUNT_TO, 34);
	const count = ease(frame, COUNT_FROM, COUNT_TO - COUNT_FROM);
	const unit = ' kg';
	const size = fitTitle(totalKg.toFixed(1) + unit, 820, 330);
	const whole = (widthAt1000(totalKg.toFixed(1) + unit) * size) / 1000;
	const left = 540 - whole / 2;
	const number = (widthAt1000(totalKg.toFixed(1)) * size) / 1000;
	const fastEmblem = frame < 14;
	const fastTitle = frame >= TITLE_AT - 8 && frame < TITLE_AT + 12;
	const tab = slam(frame, TITLE_AT + BEAT * 0.75);
	return (
		<AbsoluteFill>
			{fastEmblem ? (
				<CameraMotionBlur samples={7} shutterAngle={260}>
					<Emblem />
				</CameraMotionBlur>
			) : (
				<Emblem />
			)}
			{fastTitle ? (
				<CameraMotionBlur samples={6} shutterAngle={240}>
					<Program />
				</CameraMotionBlur>
			) : (
				<Program />
			)}
			{tab > 0 ? (
				<Tab text={copy.ranking} y={1032} size={78} open={tab} />
			) : null}
			{panel > 0 ? (
				<AbsoluteFill
					style={{
						transform: `translateY(${away(panel, 900)}px) scale(${1 + 0.045 * hit})`,
						transformOrigin: '50% 78%',
					}}
				>
					{/* the light that bursts out when the total lands */}
					<div
						style={{
							position: 'absolute',
							left: -260,
							top: 1000,
							width: 1600,
							height: 1000,
							opacity: hit * (0.45 + 0.55 * bass),
							background:
								'radial-gradient(50% 50% at 50% 50%, rgba(255,120,128,.95) 0%, rgba(225,29,42,.65) 32%, rgba(225,29,42,0) 100%)',
							mixBlendMode: 'screen',
						}}
					/>
					<Glass
						x={60}
						y={1230}
						width={960}
						height={500}
						tone="crimson"
						radius={36}
						heat={Math.max(hit, bass * 0.25)}
						sweep={ease(frame, COUNT_TO, 44)}
					/>
					<div
						style={{
							position: 'absolute',
							left: 90,
							right: 90,
							top: 1268,
							textAlign: 'center',
							fontFamily: LABEL,
							fontWeight: 700,
							fontSize: lang === 'en' ? 50 : 42,
							color: BRAND.white,
						}}
					>
						{copy.members}
					</div>
					<Stat
						text={copy.total}
						x={540}
						y={1412}
						size={74}
						color={BRAND.blush}
						align="center"
					/>
					<Wheels
						value={totalKg}
						progress={count}
						right={left + number}
						y={1682}
						size={size}
					/>
					<Stat
						text="kg"
						x={left + number + size * 0.16}
						y={1682}
						size={size}
					/>
				</AbsoluteFill>
			) : null}
		</AbsoluteFill>
	);
};
