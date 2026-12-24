import {Composition} from 'remotion';
import sample from '../data/hybrid-coaching-a.json';
import {engine, toData} from './engine';
import {Leaderboard} from './Leaderboard';
import {RankingVideo} from './RankingVideo';
import {leaderboardSchema} from './schema';
import {TOTAL} from './timeline';
import './style.css';

const FPS = 60;

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition
				id="Ranking"
				component={RankingVideo}
				durationInFrames={TOTAL}
				fps={FPS}
				width={1080}
				height={1920}
				defaultProps={{lang: 'en' as const}}
			/>
			<Composition
				id="Ranking-BM"
				component={RankingVideo}
				durationInFrames={TOTAL}
				fps={FPS}
				width={1080}
				height={1920}
				defaultProps={{lang: 'ms' as const}}
			/>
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
		</>
	);
};
