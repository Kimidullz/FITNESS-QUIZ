import React from 'react';
import {Img, useCurrentFrame} from 'remotion';
import icon from '../../../checkin/icon-512.png';
import {BRAND, COPY, EVENT, type Lang} from '../data/rankingData';
import {DISPLAY, widthAt1000} from '../lib/fonts';
import {away, ease, slam} from '../lib/motion';

// Small logo and title on top, from the Top 10 until the podium
export const Bug: React.FC<{readonly lang: Lang; readonly from: number; readonly to: number}> = ({
	lang,
	from,
	to,
}) => {
	const frame = useCurrentFrame();
	const show = slam(frame, from + 14);
	const leave = ease(frame, to - 8, 8);
	if (show === 0 || leave === 1) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: 54,
				top: 58,
				display: 'flex',
				gap: 20,
				alignItems: 'center',
				transform: `translateX(${away(show, -520) - leave * 640}px)`,
				fontFamily: DISPLAY,
				fontStyle: 'italic',
				fontWeight: 900,
				color: BRAND.white,
				lineHeight: 1,
			}}
		>
			<Img src={icon} style={{width: 88, height: 88, borderRadius: 18}} />
			<div>
				<div style={{fontSize: 50}}>{EVENT.program}</div>
				<div style={{fontSize: 34, color: BRAND.blush, marginTop: 6}}>
					{COPY[lang].ranking}
				</div>
			</div>
		</div>
	);
};

export const TICKER = {top: 1812, height: 66};

export const Ticker: React.FC<{readonly lang: Lang}> = ({lang}) => {
	const frame = useCurrentFrame();
	const words =
		[
			EVENT.brand,
			EVENT.hashtag,
			COPY[lang].differ,
			`${EVENT.program} ${COPY[lang].ranking}`,
		].join('   /   ') + '   /   ';
	const size = 40;
	const width = (widthAt1000(words) * size) / 1000;
	const up = ease(frame, 20, 30);
	return (
		<div
			style={{
				position: 'absolute',
				left: -20,
				right: -20,
				top: TICKER.top,
				height: TICKER.height,
				transform: `translateY(${(1 - up) * 140}px)`,
				background: `linear-gradient(180deg, rgba(255,255,255,.1), rgba(255,255,255,0) 50%), ${BRAND.glass}`,
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: 0,
					height: 4,
					background: `linear-gradient(90deg, ${BRAND.white} 0%, ${BRAND.white} 46%, ${BRAND.crimson} 54%, ${BRAND.crimson} 100%)`,
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: 14,
					whiteSpace: 'pre',
					fontFamily: DISPLAY,
					fontStyle: 'italic',
					fontWeight: 900,
					fontSize: size,
					lineHeight: 1.05,
					color: BRAND.white,
					transform: `translateX(${-((frame * 2.1) % width)}px)`,
				}}
			>
				{words + words + words}
			</div>
		</div>
	);
};
