import React, {useMemo} from 'react';
import {BRAND} from '../data/rankingData';
import {CROWN, crownGeometry, crownPoint, METAL} from './metal';

export const Crown: React.FC = () => {
	const wall = useMemo(() => crownGeometry(), []);
	const gold = <meshStandardMaterial {...METAL.gold} metalness={1} side={2} />;
	const tip = 1 + CROWN.flare * crownPoint(0);
	return (
		<group>
			<mesh geometry={wall}>{gold}</mesh>
			{[0.03, 0.25].map((y) => (
				<mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
					<torusGeometry args={[1.02 + y * CROWN.flare, 0.055, 14, 72]} />
					{gold}
				</mesh>
			))}
			{new Array(CROWN.points).fill(0).map((_, i) => {
				const a = (i / CROWN.points) * Math.PI * 2;
				const b = a + Math.PI / CROWN.points;
				return (
					<React.Fragment key={a}>
						<mesh
							position={[
								Math.sin(a) * tip,
								crownPoint(0) + 0.06,
								Math.cos(a) * tip,
							]}
						>
							<sphereGeometry args={[0.105, 20, 14]} />
							{gold}
						</mesh>
						<mesh
							position={[Math.sin(b) * 1.05, 0.14, Math.cos(b) * 1.05]}
							scale={[1, 1, 0.8]}
						>
							<sphereGeometry args={[0.085, 18, 12]} />
							<meshStandardMaterial
								color={BRAND.crimson}
								metalness={0.2}
								roughness={0.08}
								envMapIntensity={2}
							/>
						</mesh>
					</React.Fragment>
				);
			})}
		</group>
	);
};
