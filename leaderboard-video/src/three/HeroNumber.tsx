import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {Plane, Vector3} from 'three';
import type {Tone} from '../data/rankingData';
import {clamp01, decay, ease, slam} from '../lib/motion';
import {LAND} from '../timeline';
import {Crown} from './Crown';
import {letterGeometry, METAL, type View} from './metal';
import {Pedestal} from './Pedestal';
import {Studio} from './Studio';

// Keeps the mirrored number from showing under the stage
const UNDER = [new Plane(new Vector3(0, 1, 0), 0.4)];
const CROWN_AT = LAND * 2;

// The number hangs over the stage, turns once and slams down on the beat
const Drop: React.FC<{readonly digit: 1 | 2 | 3; readonly tone: Tone; readonly bass: number}> = ({
	digit,
	tone,
	bass,
}) => {
	const frame = useCurrentFrame();
	const cap = digit === 1 ? 3.15 : 3.5;
	const geometry = letterGeometry(String(digit), cap, 0.85);
	const hit = slam(frame, LAND);
	const hang = 2.1 + ease(frame, 0, LAND, 0.9, 0);
	// Past the target the spring would push it through the floor, so it hops up instead
	const y = hit < 1 ? (1 - hit) * hang : (hit - 1) * 0.9;
	const squash = 1 - 0.09 * decay(frame, LAND, 14);
	const spin =
		ease(frame, 0, LAND + 4, -Math.PI * 1.1, -0.2) +
		interpolate(frame, [LAND, 300], [0, 0.42], {extrapolateLeft: 'clamp'});
	const crown = slam(frame, CROWN_AT);
	const lean = cap * 0.115; // the letters are italic, so the top sits to the right
	const solid = (clip: Plane[] | null) => (
		<group rotation-y={spin} scale={[2 - squash, squash, 2 - squash]}>
			<mesh geometry={geometry}>
				<meshStandardMaterial
					{...METAL[tone]}
					metalness={1}
					clippingPlanes={clip}
				/>
			</mesh>
			{digit === 1 && !clip && frame >= CROWN_AT - 7 ? (
				<group
					position={[lean, Number(cap) + (1 - crown) * 2.4, 0]}
					rotation={[0.16, spin * -0.5, -0.12 + (1 - crown) * 0.7]}
					scale={0.86}
				>
					<Crown />
				</group>
			) : null}
		</group>
	);
	return (
		<>
			<Pedestal
				tone={tone}
				glow={bass}
				close={clamp01(1 - y / 1.6)}
				shadow={[digit === 1 ? 2.4 : 3.3, 2]}
			/>
			<group position-y={y + 0.01}>{solid(null)}</group>
			{/* the same number upside down under the mirror floor */}
			<group position-y={-y - 0.02} scale-y={-1}>
				{solid(UNDER)}
			</group>
		</>
	);
};

export const HERO = {width: 1080, height: 1200};

export const HeroNumber: React.FC<{
	readonly digit: 1 | 2 | 3;
	readonly tone: Tone;
	readonly bass: number;
}> = ({digit, tone, bass}) => {
	const frame = useCurrentFrame();
	// The camera punches in on the landing and then keeps creeping closer
	const punch = slam(frame, LAND);
	const far = digit === 1 ? 5.5 : 2.6;
	const z =
		12.3 +
		(1 - punch) * far -
		interpolate(frame, [LAND, 300], [0, 0.55], {extrapolateLeft: 'clamp'});
	const view: View = {
		fov: 28,
		position: [Math.sin(frame / 90) * 0.5, 2.7 + (1 - punch) * 0.8, z],
		target: [0, digit === 1 ? 2.0 : 1.72, 0],
	};
	return (
		<Studio
			{...HERO}
			tone={tone}
			view={view}
			turn={ease(frame, LAND - 10, 70, -1.5, 0.15) + frame * 0.005}
			flare={bass}
		>
			<Drop digit={digit} tone={tone} bass={bass} />
		</Studio>
	);
};
