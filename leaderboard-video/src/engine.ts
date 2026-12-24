// The drawing lives in the coach page (checkin/coach/video.js), so this video and the one coaches make on their phones are the same.
import WDTVideo from '../../checkin/coach/video.js';
import {create} from './phone/stage';
import type {LeaderboardProps} from './schema';

type Row = {
	pos: number;
	name: string;
	group: string;
	pct: number;
	diff: number | null;
};
type Scene = {k: string; rows: Row[]; a: number; b: number; len: number};
type Painter = {len: number; plan: Scene[]; draw: (seconds: number) => void};
type Engine = {
	W: number;
	H: number;
	FPS: number;
	FR: number;
	CUT: Record<string, [number, number]>;
	FONTS: string[];
	stage3d: (scale?: number) => {close: () => void};
	rank: (participants: LeaderboardProps['participants']) => Row[];
	data: (options: object) => {rows: Row[]};
	plan: (data: {rows: Row[]}) => Scene[];
	painter: (
		g: CanvasRenderingContext2D,
		data: object,
		images: object,
	) => Painter;
};

// The coach page loads the 3D part as a file of its own (checkin/vendor/stage3d.js). Here it comes straight from the source.
Object.assign(window, {WDTStage: {create}});

export const engine = WDTVideo as Engine;

// Checks the list, sorts it by % lost and gives shared places before anything is drawn.
export const toData = ({campaign, participants}: LeaderboardProps) =>
	engine.data({
		lang: campaign.language ?? 'ms',
		kind: campaign.measure === 'size' ? 's' : 'w',
		title: campaign.programTitle,
		month: campaign.period,
		brand: campaign.brandName,
		tag: campaign.hashtag,
		foot: campaign.disclaimer,
		rows: engine.rank(participants),
	});
