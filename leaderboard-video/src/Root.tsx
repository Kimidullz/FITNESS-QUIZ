import {Composition} from 'remotion';
import sample from '../data/hybrid-coaching-a.json';
import {engine, toData} from './engine';
import {Leaderboard} from './Leaderboard';
import {leaderboardSchema} from './schema';
import './style.css';

const FPS = 60;

export const RemotionRoot: React.FC = () => {
	return (
		<Composition
			id="Leaderboard"
			component={Leaderboard}
			durationInFrames={FPS}
			fps={FPS}
			width={1080}
			height={1920}
			schema={leaderboardSchema}
			defaultProps={sample}
			// Small groups have fewer scenes, so the length follows the list. A wrong list stops here, before rendering.
			calculateMetadata={({props}) => {
				const plan = engine.plan(toData(props));
				return {durationInFrames: Math.round(plan[plan.length - 1].b * FPS)};
			}}
		/>
	);
};
