import {engine} from '../engine';

export const BRAND = {
	crimson: '#E11D2A',
	obsidian: '#09090D',
	gold: '#F5B700',
	white: '#FFFFFF',
	// Light crimson for small text: plain crimson is too dark to read on obsidian.
	blush: '#FFB9BE',
	glass: 'rgba(16, 16, 22, 0.85)',
} as const;

export type Tone = 'crimson' | 'bronze' | 'silver' | 'gold' | 'chrome';

// From dark to light, for text faces, light and embers
export const TONES: Record<
	Tone,
	{dark: string; mid: string; light: string; rgb: [number, number, number]}
> = {
	crimson: {
		dark: '#5E0710',
		mid: '#E11D2A',
		light: '#FF8A90',
		rgb: [225, 29, 42],
	},
	bronze: {
		dark: '#5A2A0E',
		mid: '#C9793A',
		light: '#FFD9B5',
		rgb: [226, 128, 58],
	},
	silver: {
		dark: '#4A515C',
		mid: '#B9C1CC',
		light: '#FFFFFF',
		rgb: [176, 196, 226],
	},
	gold: {dark: '#7A4E00', mid: '#F5B700', light: '#FFF1B0', rgb: [245, 183, 0]},
	chrome: {
		dark: '#3A3E47',
		mid: '#D5DAE2',
		light: '#FFFFFF',
		rgb: [225, 60, 70],
	},
};

export type Lang = 'en' | 'ms';

export const EVENT = {
	brand: 'TEAM POWERFIT MALAYSIA',
	program: 'HYBRID COACHING A',
	// The title stands on two lines so it can be big
	programLines: ['HYBRID', 'COACHING A'],
	hashtag: '#TEAMPOWERFITMALAYSIA',
	date: {en: 'DECEMBER 2026', ms: 'DISEMBER 2026'},
	audio: 'audio/arena-30s.mp3',
} as const;

const members = [
	{name: 'Mohd Faizal', kgLost: 2.8, percentLost: 3.1},
	{name: 'Siti Aminah', kgLost: 2.2, percentLost: 2.9},
	{name: 'Aina', kgLost: 1.9, percentLost: 2.7},
	{name: 'Azman', kgLost: 2.1, percentLost: 2.5},
	{name: 'Farid', kgLost: 1.6, percentLost: 1.9},
	{name: 'Amir', kgLost: 1.4, percentLost: 1.7},
	{name: 'Linda', kgLost: 1.0, percentLost: 1.4},
	{name: 'Nurul Huda', kgLost: 0.9, percentLost: 1.4},
	{name: 'Kavitha', kgLost: 0.8, percentLost: 1.2},
	{name: 'Jason', kgLost: 0.7, percentLost: 0.8},
	{name: 'Rosnah', kgLost: 0.5, percentLost: 0.7},
	{name: 'Hana', kgLost: 0.2, percentLost: 0.3},
];

export type Member = {rank: number; name: string; kg: number; pct: number};

// Checked, sorted by % lost and numbered with the same rule as the app: two people at 7 means the next one is 9.
export const ranking: Member[] = engine.rank(members).map((r) => ({
	rank: r.pos,
	name: r.name,
	kg: r.diff ?? 0,
	pct: r.pct,
}));

const place = (rank: number) => {
	const found = ranking.filter((m) => m.rank === rank);
	if (found.length !== 1)
		throw new Error(
			`This cut needs exactly one person at number ${rank}, the list has ${found.length}. Use the "Leaderboard" composition for shared places.`,
		);
	return found[0];
};

export const champion = place(1);
export const second = place(2);
export const third = place(3);
export const topTen = ranking.filter((m) => m.rank > 3 && m.rank <= 10);
export const totalKg =
	Math.round(ranking.reduce((sum, m) => sum + m.kg, 0) * 10) / 10;

export const minus = (n: number) => `\u2212${n.toFixed(1)}`;

const many = ranking.length;

export const COPY = {
	en: {
		ranking: `RANKING \u2022 ${EVENT.date.en}`,
		members: `${many} members lost weight`,
		total: 'TOTAL LOST',
		number: (n: number) => `NUMBER ${n}`,
		champion: 'CHAMPION',
		who: 'WHO IS',
		one: 'NUMBER 1',
		done: ['WELL DONE,', 'EVERYONE'],
		differ: 'RESULTS DIFFER FOR EVERYONE',
	},
	ms: {
		ranking: `RANKING \u2022 ${EVENT.date.ms}`,
		members: `${many} ahli berjaya menurunkan berat badan`,
		total: 'JUMLAH PENURUNAN',
		number: (n: number) => `NOMBOR ${n}`,
		champion: 'JUARA',
		who: 'SIAPA',
		one: 'NOMBOR 1',
		done: ['TAHNIAH', 'SEMUA'],
		differ: 'HASIL SETIAP ORANG BERBEZA',
	},
};
