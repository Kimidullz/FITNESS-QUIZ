import React, {useMemo} from 'react';
import {CanvasTexture} from 'three';
import {TONES, type Tone} from '../data/rankingData';
import {METAL} from './metal';

const shadowTexture = () => {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 256;
	const g = canvas.getContext('2d');
	if (g) {
		const soft = g.createRadialGradient(128, 128, 10, 128, 128, 126);
		soft.addColorStop(0, 'rgba(0,0,0,1)');
		soft.addColorStop(0.45, 'rgba(0,0,0,.75)');
		soft.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = soft;
		g.fillRect(0, 0, 256, 256);
	}
	return new CanvasTexture(canvas);
};

const R = 2.15;

// A round stage with a mirror floor. `close` is how near the number is (0 far, 1 standing on it).
export const Pedestal: React.FC<{
	readonly tone: Tone;
	readonly glow: number;
	readonly close: number;
	readonly shadow: [number, number];
}> = ({tone, glow, close, shadow}) => {
	const texture = useMemo(shadowTexture, []);
	const color = TONES[tone].mid;
	return (
		<group>
			<mesh position-y={-0.21}>
				<cylinderGeometry args={[R, R + 0.12, 0.42, 96, 1, true]} />
				<meshStandardMaterial
					color="#1a1a21"
					metalness={0.95}
					roughness={0.28}
				/>
			</mesh>
			<mesh rotation-x={-Math.PI / 2} position-y={-0.005}>
				<circleGeometry args={[R, 96]} />
				<meshBasicMaterial transparent color="#0c0c12" opacity={0.74} />
			</mesh>
			<mesh
				rotation-x={-Math.PI / 2}
				position-y={0.006}
				scale={[shadow[0], shadow[1], 1]}
			>
				<planeGeometry args={[1, 1]} />
				<meshBasicMaterial
					transparent
					map={texture}
					opacity={0.9 * close}
					depthWrite={false}
				/>
			</mesh>
			<mesh rotation-x={Math.PI / 2}>
				<torusGeometry args={[R, 0.055, 16, 128]} />
				<meshStandardMaterial {...METAL[tone]} metalness={1} />
			</mesh>
			{/* the light strip under the edge, brighter on every bass hit */}
			<mesh rotation-x={Math.PI / 2} position-y={-0.27}>
				<torusGeometry args={[R + 0.085, 0.03, 12, 128]} />
				<meshBasicMaterial color={color} toneMapped={false} />
			</mesh>
			<mesh rotation-x={Math.PI / 2} position-y={-0.27}>
				<torusGeometry args={[R + 0.09, 0.085, 12, 128]} />
				<meshBasicMaterial
					transparent
					color={color}
					toneMapped={false}
					opacity={0.18 + glow * 0.4}
					depthWrite={false}
				/>
			</mesh>
		</group>
	);
};
