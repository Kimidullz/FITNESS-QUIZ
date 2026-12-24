import React from 'react';
import {useCurrentFrame} from 'remotion';
import type {Tone} from '../data/rankingData';
import {ease, slam} from '../lib/motion';
import {BEAT} from '../timeline';
import {letterGeometry, METAL, type View} from './metal';
import {Studio} from './Studio';

const PARTS: {
	text: string;
	tone: Tone;
	cap: number;
	x: number;
	y: number;
	at: number;
}[] = [
	{text: 'TOP', tone: 'chrome', cap: 1.95, x: 0, y: 0.75, at: 3},
	{text: '3', tone: 'bronze', cap: 2.2, x: -1.6, y: -1.9, at: BEAT},
	{text: '2', tone: 'silver', cap: 2.2, x: 0.05, y: -1.9, at: BEAT * 2},
	{text: '1', tone: 'gold', cap: 2.2, x: 1.6, y: -1.9, at: BEAT * 3},
];

// TOP, 3, 2, 1: solid metal flying at the camera, one hit per beat
export const Countdown: React.FC<{readonly bass: number}> = ({bass}) => {
	const frame = useCurrentFrame();
	const view: View = {
		fov: 32,
		position: [Math.sin(frame / 40) * 0.35, 0.2, 14.2 - frame * 0.008],
		target: [0, 0, 0],
	};
	return (
		<Studio
			width={1080}
			height={1500}
			tone="chrome"
			view={view}
			turn={-1.2 + frame * 0.022}
			flare={bass}
		>
			{PARTS.map((p) => {
				const s = slam(frame, p.at);
				if (s === 0) return null;
				return (
					<mesh
						key={p.text}
						geometry={letterGeometry(p.text, p.cap, 0.7)}
						position={[p.x, p.y, (1 - s) * 9]}
						rotation={[
							(1 - s) * -0.9,
							(1 - s) * 1.1 - 0.12 + ease(frame, p.at, 60, 0, 0.12),
							0,
						]}
					>
						<meshStandardMaterial {...METAL[p.tone]} metalness={1} />
					</mesh>
				);
			})}
		</Studio>
	);
};
