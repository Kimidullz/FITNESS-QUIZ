import {Easing, interpolate, spring} from 'remotion';
import {FPS} from '../timeline';

export const SNAP = {damping: 12, stiffness: 220, mass: 0.7};
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);

// The spring reaches its target 7 frames after it starts, so it starts 7 frames early: the hit is on the beat.
export const LEAD = 7;

// 0 to 1 with a little overshoot, arriving on frame `at`
export const slam = (frame: number, at: number) =>
	frame < at - LEAD
		? 0
		: spring({frame: frame - at + LEAD, fps: FPS, config: SNAP});

// The same hit for things that travel far. The way in is the full distance or size,
// the overshoot is only a small knock, so nothing flies past its place.
export const away = (s: number, distance: number, knock = 26) =>
	s < 1 ? (1 - s) * distance : (1 - s) * Math.sign(distance) * knock * 5;
export const zoomIn = (s: number, from: number) =>
	s < 1 ? from + (1 - from) * s : 1 - (s - 1) * 0.22;

export const ease = (
	frame: number,
	from: number,
	frames: number,
	a = 0,
	b = 1,
) =>
	interpolate(frame, [from, from + frames], [a, b], {
		easing: EASE,
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});

// 1 at the hit, then it dies away. Used for light, never for position.
export const decay = (frame: number, at: number, frames: number) =>
	frame < at ? 0 : Math.exp((-3 * (frame - at)) / frames);

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
