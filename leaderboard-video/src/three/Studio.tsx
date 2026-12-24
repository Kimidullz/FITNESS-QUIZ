import {Environment, Lightformer} from '@react-three/drei';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import {NeutralToneMapping, type PerspectiveCamera} from 'three';
import {TONES, type Tone} from '../data/rankingData';
import type {View} from './metal';

// Turning the studio around the metal makes the light run over it
const Rig: React.FC<{readonly view: View; readonly turn: number}> = ({view, turn}) => {
	const {camera, scene} = useThree();
	useLayoutEffect(() => {
		const lens = camera as PerspectiveCamera;
		lens.fov = view.fov;
		lens.position.set(...view.position);
		lens.lookAt(...view.target);
		lens.updateProjectionMatrix();
		scene.environmentRotation.set(0, turn, 0);
	});
	return null;
};

export const Studio: React.FC<{
	readonly width: number;
	readonly height: number;
	readonly tone: Tone;
	readonly view: View;
	readonly turn: number;
	readonly flare?: number; // 0 to 1, from the bass
	readonly children: React.ReactNode;
}> = ({width, height, tone, view, turn, flare = 0, children}) => {
	const {light, mid} = TONES[tone];
	return (
		<ThreeCanvas
			width={width}
			height={height}
			gl={{antialias: true, alpha: true}}
			onCreated={({gl}) => {
				gl.toneMapping = NeutralToneMapping;
				gl.toneMappingExposure = 1;
				gl.localClippingEnabled = true;
			}}
		>
			<Rig view={view} turn={turn} />
			{/* A photo studio with softboxes: the reflections in the metal come from here */}
			<Environment resolution={256} frames={1}>
				<color attach="background" args={['#1b1b20']} />
				{/* behind the camera, seen in the front faces: bright above, a dark horizon, light again below */}
				<Lightformer
					form="rect"
					intensity={1.5}
					position={[0, 4.6, 6]}
					target={[0, 0, 0]}
					scale={[16, 3.4, 1]}
				/>
				<Lightformer
					form="rect"
					intensity={3.4}
					position={[0, 1.9, 8]}
					target={[0, 0, 0]}
					scale={[16, 0.7, 1]}
				/>
				<Lightformer
					form="rect"
					intensity={0.9}
					position={[0, -2.2, 7]}
					target={[0, 0, 0]}
					scale={[16, 2.6, 1]}
					color={light}
				/>
				<Lightformer
					form="rect"
					intensity={2.4}
					position={[0, -4.4, 5]}
					target={[0, 0, 0]}
					scale={[16, 1, 1]}
					color={light}
				/>
				{/* slanted strips: they are the light sweeps when the studio turns */}
				{[-1.15, -0.25, 0.75, 1.9].map((a, i) => (
					<Lightformer
						key={a}
						form="rect"
						intensity={i % 2 ? 5 : 3.2}
						position={[Math.sin(a) * 7, 0.4, Math.cos(a) * 7]}
						rotation={[0, a + Math.PI, 0.32]}
						scale={[i % 2 ? 0.55 : 1.1, 12, 1]}
					/>
				))}
				{/* roof, sides and back: the rims */}
				<Lightformer
					form="rect"
					intensity={3}
					position={[0, 7, 0]}
					rotation-x={Math.PI / 2}
					scale={[9, 6, 1]}
				/>
				<Lightformer
					form="rect"
					intensity={4}
					position={[-7, 1, -1]}
					rotation-y={Math.PI / 2}
					scale={[2, 9, 1]}
				/>
				<Lightformer
					form="rect"
					intensity={4}
					position={[7, 1, -1]}
					rotation-y={-Math.PI / 2}
					scale={[2, 9, 1]}
				/>
				<Lightformer
					form="rect"
					intensity={1.6}
					position={[0, 2, -7]}
					scale={[12, 6, 1]}
					color={mid}
				/>
			</Environment>
			<ambientLight intensity={0.25} />
			<directionalLight position={[-3, 6, 7]} intensity={0.9 + flare * 1.3} />
			<pointLight
				position={[3.5, 3.5, 6]}
				intensity={6 + flare * 22}
				color={light}
			/>
			{children}
		</ThreeCanvas>
	);
};
