import React from 'react';
import {AbsoluteFill, Img, useCurrentFrame} from 'remotion';
import icon from '../../../checkin/icon-512.png';
import {TICKER} from '../components/Broadcast';
import {Stat, Title} from '../components/Title';
import {
	BRAND,
	champion,
	COPY,
	EVENT,
	minus,
	second,
	third,
	TONES,
	type Lang,
} from '../data/rankingData';
import {useBass} from '../lib/audio';
import {fitTitle, LABEL, widthAt1000} from '../lib/fonts';
import {away, ease, slam, zoomIn} from '../lib/motion';
import {projector} from '../three/metal';
import {
	BLOCK,
	PODIUM,
	PodiumBlocks,
	podiumView,
	STEPS,
} from '../three/PodiumBlocks';

const WHO = {1: champion, 2: second, 3: third};
const STAGE = TICKER.top - PODIUM.height + 100;

// Name on top of each step, kg and % on the front. They follow the 3D camera.
const Labels: React.FC = () => {
	const frame = useCurrentFrame();
	const project = projector(podiumView(frame), PODIUM.width, PODIUM.height);
	return (
		<>
			{STEPS.map(({place, tone, x, height, at}) => {
				const member = WHO[place];
				const s = slam(frame, at + 10);
				if (s === 0) return null;
				const count = ease(frame, at + 6, 30);
				const roof = project(x, height, BLOCK.depth / 2);
				const digit = project(
					x,
					height - (place === 1 ? 1.72 : 1.48),
					BLOCK.depth / 2,
				);
				const kg = roof.unit * 0.6;
				const pct = roof.unit * 0.37;
				const words = member.name.split(' ');
				const name = roof.unit * 0.335;
				return (
					<React.Fragment key={place}>
						<div
							style={{
								position: 'absolute',
								left: roof.x - 170,
								width: 340,
								bottom: PODIUM.height - project(x, height, 0).y + 18,
								textAlign: 'center',
								fontFamily: LABEL,
								fontWeight: 700,
								fontSize: name,
								lineHeight: 1.06,
								letterSpacing: '-0.02em',
								color: BRAND.white,
								transform: `scale(${s})`,
								transformOrigin: '50% 100%',
							}}
						>
							{words.map((w) => (
								<div key={w}>{w}</div>
							))}
						</div>
						<Stat
							text={`${minus(member.kg * count)} kg`}
							x={digit.x}
							y={digit.y + kg * 0.7 + roof.unit * 0.2}
							size={kg}
							align="center"
						/>
						<Stat
							text={`${minus(member.pct * count)}%`}
							x={digit.x}
							y={digit.y + kg * 0.7 + pct * 0.7 + roof.unit * 0.36}
							size={pct}
							color={TONES[tone].light}
							align="center"
						/>
					</React.Fragment>
				);
			})}
		</>
	);
};

export const Scene4FinalPodium: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const frame = useCurrentFrame();
	const bass = useBass();
	const [first, last] = COPY[lang].done;
	const a = slam(frame, 8);
	const brand = 62;
	const wide = (widthAt1000(EVENT.brand) * brand) / 1000;
	return (
		<AbsoluteFill>
			<div
				style={{
					position: 'absolute',
					left: -100,
					top: 420,
					width: 1280,
					height: 1500,
					opacity: 0.4 + bass * 0.4,
					background:
						'radial-gradient(50% 50% at 50% 52%, rgba(245,183,0,.5) 0%, rgba(225,29,42,.28) 48%, rgba(225,29,42,0) 100%)',
					mixBlendMode: 'screen',
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: STAGE,
					...PODIUM,
					overflow: 'hidden',
				}}
			>
				<PodiumBlocks bass={bass} />
				<Labels />
			</div>
			<AbsoluteFill style={{transform: `translateY(${away(a, -500)}px)`}}>
				<Img
					src={icon}
					style={{
						position: 'absolute',
						left: 540 - (wide + 118) / 2,
						top: 70,
						width: 96,
						height: 96,
						borderRadius: 20,
					}}
				/>
				<Stat
					text={EVENT.brand}
					x={540 - (wide + 118) / 2 + 118}
					y={140}
					size={brand}
				/>
			</AbsoluteFill>
			{[first, last].map((words, i) => {
				const hit = slam(frame, 14 + i * 7);
				return hit > 0 ? (
					<AbsoluteFill
						key={words}
						style={{
							transform: `scale(${zoomIn(hit, 2.8)})`,
							transformOrigin: '540px 380px',
							opacity: Math.min(1, hit * 2),
						}}
					>
						<Title
							text={words}
							x={540}
							y={i ? 570 : 362}
							size={fitTitle(last, 900, 222)}
							depth={12}
							sweep={ease(frame, 34 + i * 6, 70)}
						/>
					</AbsoluteFill>
				) : null;
			})}
		</AbsoluteFill>
	);
};
