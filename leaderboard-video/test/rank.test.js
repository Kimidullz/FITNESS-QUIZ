const test = require('node:test');
const assert = require('node:assert');
const {spring} = require('remotion');

global.window = {};
require('../../checkin/coach/video.js');
const {rank, plan, data, spring: land} = global.window.WDTVideo;
const sample = require('../data/hybrid-coaching-a.json');

const people = (...pct) => pct.map((percentLost, i) => ({name: 'P' + i, percentLost, kgLost: 1}));
const places = (list) => rank(list).map((p) => p.pos);

test('the sample group: Linda and Nurul Huda share 7, Kavitha is 9', () => {
	const r = rank([...sample.participants].reverse());
	assert.deepStrictEqual(
		r.map((p) => [p.pos, p.name]),
		[[1, 'Mohd Faizal'], [2, 'Siti Aminah'], [3, 'Aina'], [4, 'Azman'], [5, 'Farid'], [6, 'Amir'], [7, 'Linda'], [7, 'Nurul Huda'], [9, 'Kavitha'], [10, 'Jason'], [11, 'Rosnah'], [12, 'Hana']],
	);
	assert.strictEqual(data({rows: r}).sum.toFixed(1), '16.1');
});

test('shared places skip the next ones', () => {
	assert.deepStrictEqual(places(people(5, 5, 4)), [1, 1, 3]);
	assert.deepStrictEqual(places(people(5, 4, 4, 4, 3)), [1, 2, 2, 2, 5]);
	assert.deepStrictEqual(places(people(2, 2, 2)), [1, 1, 1]);
});

test('people who show the same % share a place, even if the raw numbers differ', () => {
	assert.deepStrictEqual(places(people(1.44, 1.38, 1.3)), [1, 1, 3]);
});

test('the video shows everyone in the Top 10, shared places too, and stops there', () => {
	const shown = plan({rows: rank(people(9, 9, 8, 7, 7, 7, 6, 5, 4, 3, 3, 2, 1))}).flatMap((s) => s.rows);
	assert.deepStrictEqual(shown.map((r) => r.pos).sort((a, b) => a - b), [1, 1, 3, 4, 4, 4, 7, 8, 9, 10, 10]);
});

test('wrong data stops the video', () => {
	assert.throws(() => rank([]), /No participants/);
	assert.throws(() => rank([{name: '', percentLost: 1, kgLost: 1}]), /no name/);
	assert.throws(() => rank([{name: 'A', percentLost: 'x', kgLost: 1}]), /percentLost/);
	assert.throws(() => rank([{name: 'A', percentLost: null, kgLost: 1}]), /percentLost/);
	assert.throws(() => rank([{name: 'A', percentLost: 1, kgLost: -1}]), /kgLost/);
});

test('people with no loss get no place', () => {
	assert.strictEqual(rank(people(1, 0)).length, 1);
});

test('the landing is the same spring as Remotion: stiffness 220, damping 12, mass 0.7', () => {
	for (let frame = 1; frame <= 60; frame++) {
		const real = spring({frame, fps: 60, config: {stiffness: 220, damping: 12, mass: 0.7}});
		assert.ok(Math.abs(real - land(frame / 60)) < 0.02, `frame ${frame}: ${real} and ${land(frame / 60)}`);
	}
});
