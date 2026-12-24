import {RoundedBox} from '@react-three/drei';
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {TONES, type Tone} from '../data/rankingData';
import {ease, slam} from '../lib/motion';
import {BEAT} from '../timeline';
import {Crown} from './Crown';
import {letterGeometry, METAL, type View} from './metal';
import {Studio} from './Studio';

export const STEPS: {
	place: 1 | 2 | 3;
	tone: Tone;
	x: number;
	height: number;
	at: number;
}[] = [
	{place: 2, tone: 'silver', x: -2.08, height: 3.55, at: BEAT * 2},
	{place: 1, tone: 'gold', x: 0, height: 4.3, at: BEAT * 3},
	{place: 3, tone: 'bronze', x: 2.08, height: 3.1, at: BEAT},
];
export const BLOCK = {width: 1.98, depth: 1.5, slab: 0.17};
export const PODIUM = {width: 1080, height: 1290};

// The camera starts close to the floor in the middle and pulls back until all three steps fit
export const podiumView = (frame: number): View => {
	const back = ease(frame, 0, BEAT * 4);
	return {
		fov: 25,
		position: [
			0,
			1.4 + back * 1.6,
			10 + back * 8.6 - Math.max(0, frame - BEAT * 4) * 0.0022,
		],
		target: [0, 2.0 + back * 0.62, 0],
	};
};

export const PodiumBlocks: React.FC<{readonly bass: number}> = ({bass}) => {
	const frame = useCurrentFrame();
	return (
		<Studio
			{...PODIUM}
			tone="gold"
			view={podiumView(frame)}
			turn={-0.9 + frame * 0.007}
			flare={bass}
		>
			{/* the floor the three steps stand on, deep enough to hide them until they rise */}
			<mesh position={[0, -1, 0]}>
				<boxGeometry args={[6.5, 2, 2]} />
				<meshStandardMaterial
					color="#14141b"
					metalness={0.85}
					roughness={0.3}
				/>
			</mesh>
			<mesh position={[0, -0.3, 1.01]}>
				<boxGeometry args={[6.5, 0.05, 0.03]} />
				<meshBasicMaterial color={TONES.crimson.mid} toneMapped={false} />
			</mesh>
			{STEPS.map(({place, tone, x, height, at}) => {
				const up = slam(frame, at);
				if (up === 0) return null;
				const metal = <meshStandardMaterial {...METAL[tone]} metalness={1} />;
				const front = BLOCK.depth / 2;
				const trim = height - BLOCK.slab;
				return (
					<group
						key={place}
						position={[
							x,
							(up < 1 ? up - 1 : (up - 1) * 0.06) * (height + 0.4),
							0,
						]}
					>
						<mesh position={[0, trim / 2, 0]}>
							<boxGeometry
								args={[BLOCK.width - 0.06, trim, BLOCK.depth - 0.06]}
							/>
							<meshStandardMaterial
								color="#14141b"
								metalness={0.85}
								roughness={0.3}
							/>
						</mesh>
						<RoundedBox
							args={[BLOCK.width, BLOCK.slab, BLOCK.depth]}
							radius={0.05}
							smoothness={4}
							position={[0, height - BLOCK.slab / 2, 0]}
						>
							{metal}
						</RoundedBox>
						{[-1, 1].map((side) => (
							<mesh
								key={side}
								position={[
									side * (BLOCK.width / 2 - 0.045),
									trim / 2,
									front - 0.02,
								]}
							>
								<boxGeometry args={[0.055, trim, 0.055]} />
								{metal}
							</mesh>
						))}
						<mesh
							geometry={letterGeometry(
								String(place),
								place === 1 ? 1.3 : 1.1,
								0.2,
							)}
							position={[0, height - (place === 1 ? 1.72 : 1.48), front + 0.08]}
						>
							{metal}
						</mesh>
						{place === 1 && frame > at + 8 ? (
							<group
								position={[
									0,
									height + 0.98 + (1 - slam(frame, at + 15)) * 2,
									0.1,
								]}
								rotation={[0.14, frame * 0.012, 0]}
								scale={0.46}
							>
								<Crown />
							</group>
						) : null}
					</group>
				);
			})}
		</Studio>
	);
};
