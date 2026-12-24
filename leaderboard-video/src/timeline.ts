// 120 beats a minute at 60 frames a second: one beat is 30 frames. sound/arena.py puts its hits on the same beats.
export const FPS = 60;
export const BEAT = 30;
export const TOTAL = 60 * BEAT;

export const SCENES = {
	intro: {from: 0, frames: 240},
	top10: {from: 240, frames: 360},
	top3: {from: 600, frames: 900},
	podium: {from: 1500, frames: 300},
} as const;

// Inside scene 3, counted from the start of the scene
export const REVEALS = {
	countdown: {from: 0, frames: 120},
	third: {from: 120, frames: 180},
	second: {from: 300, frames: 180},
	suspense: {from: 480, frames: 120},
	champion: {from: 600, frames: 300},
} as const;

// In every reveal the number lands one beat in, the name follows half a beat later
export const LAND = BEAT;
export const PLATE = BEAT * 1.5;

// Whip and flash: [frame, strength]
export const CUTS: [number, number][] = [
	[240, 0.6],
	[600, 0.7],
	[720, 0.6],
	[900, 0.65],
	[1080, 0.35],
	[1200, 0.6],
	[1500, 0.6],
];

// Moments that may shake the camera: [frame, strength]. How hard it shakes also depends on the bass at that moment.
export const IMPACTS: [number, number][] = [
	[0, 0.7],
	[60, 0.7],
	[180, 1.1],
	[240, 0.6],
	[600, 0.8],
	[630, 0.6],
	[660, 0.7],
	[690, 0.9],
	[750, 1.1],
	[930, 1.15],
	[1230, 1.7],
	[1260, 0.6],
	[1530, 0.6],
	[1560, 0.7],
	[1590, 1],
	[1680, 0.7],
];
