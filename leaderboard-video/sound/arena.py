"""Makes public/audio/arena-30s.mp3, the music of the 30-second broadcast cut: 120 beats a minute, so every scene change and every hit sits on a beat.
The instruments and the CC0 sounds are the ones of the coach page (checkin/coach/sound/music.py, SOURCES.md).
Run: python3 arena.py FREESOUND_FOLDER ../../.claude/skills/sound-effects/sfx ../public/audio/arena-30s.mp3   (numpy, scipy, ffmpeg)"""
import os, subprocess, sys
import numpy as np
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../checkin/coach/sound/music.py')).read()
exec(SRC[:SRC.index('def part(')])          # kick, clap, hat, chord, bass, pluck, brass and the loaded sounds
B = 24000; N = 60 * B                       # one beat = half a second, 60 beats
m, s, d = (np.zeros((N + 6 * SR, 2)) for _ in range(3))
def add(bus, x, beat, g=1.):
    a = int(beat * B)
    if a < 0: x = x[-a:]; a = 0
    x = x[:len(bus) - a]; bus[a:a + len(x)] += x * g
def groove(a, b, claps=True, hats=True):
    for k in range(a, b):
        add(d, K, k)
        if claps and k % 2: add(d, C, k)
        if hats: add(d, hat(), k); add(d, hat(True), k + .5); add(d, hat(), k + .25, .55); add(d, hat(), k + .75, .55)
def harm(seq, cut=2600):                    # (chord, first beat, beats)
    for c, a, l in seq:
        for k in range(l * 2): add(m, bass(roots[id(c)] + (12 if k % 4 == 3 else 0), int(B * .46)), a + k * .5)
        for q in (0, .75, 1.5, 2.5, 3, 3.75, 4, 4.75, 5.5):
            if q < l: add(m, chord(c + [c[0] + 12], int(.34 * SR), cut, .13), a + q, 1.25)
def rolls(a, l, g): add(s, roll[-int(l * B):] * np.linspace(.3, 1, len(roll[-int(l * B):]))[:, None], a, g)
def rise(end, l, g=.24):
    k = int(l * B); t = np.arange(k) / k; x = rng.normal(0, 1, (k, 2)); lo, hi = filt(x, 1200), filt(x, 3500, 'high')
    add(s, (lo * (1 - t)[:, None] + hi * t[:, None] * 1.4) * (t ** 2)[:, None], end - l, g)
def swish(beat, g=.4): add(s, whoosh, beat - .35 * SR / B, g)
SUB = lambda l=.9: (lambda n: st(np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-np.arange(n) / SR / .05)) / SR) * np.exp(-np.arange(n) / SR / .32)))(int(l * SR))
def slam(beat, g=1.): add(s, hit, beat, .85 * g); add(s, punch, beat, .7 * g); add(d, SUB(), beat, .95 * g)

# 0-4 s: opener. Emblem, title, then the counter lands on beat 6
slam(0); add(s, crash, 0, .4); slam(2, .8); groove(2, 6, claps=False); harm([(Dm, 2, 4)], 1900); rolls(4, 2, .5); rise(6, 2); slam(6, 1); add(s, crash, 6, .5); add(s, cheer[:3 * SR], 6, .3); groove(7, 8); harm([(Bb, 6, 2)], 2600)
for k in range(12): add(s, punch, 4 + k / 6, .1 + k * .012)          # the scoreboard ticking up
swish(8, .5)
# 4-10 s: Top 10. One card per beat from beat 9 to 15, the tune climbs with them
slam(8, .85); add(s, crash, 8, .3); groove(8, 20); harm([(Dm, 8, 4), (Bb, 12, 4), (Cc, 16, 4)], 3000)
for k in range(7): add(s, punch, 9 + k, .34 + k * .03); add(m, pluck([74, 77, 81, 82, 86, 89, 93][k], .24, .26, (-1) ** k * .4), 9 + k); add(s, whoosh, 9 + k - .3 * SR / B, .13)
rise(20, 3); swish(20, .55)
# 10-12 s: TOP, 3, 2, 1
for k, g in ((20, .9), (21, .7), (22, .8), (23, .95)): slam(k, g)
add(m, chord(Am + [69], 4 * B - 900, 1500), 20, .8); rolls(20, 4, .55); swish(24, .5)
# 12-18 s: number 3 and number 2. The number lands one beat in
for a, c, c2, cl, mel in ((24, Dm, Bb, .36, (74, 77, 81)), (30, Ff, Cc, .46, (77, 81, 84))):
    add(s, whoosh, a + 1 - .3 * SR / B, .3); slam(a + 1, 1); add(s, crash, a + 1, .55); groove(a, a + 6); harm([(c, a, 4), (c2, a + 4, 2)], 3200)
    add(m, brass([x + 12 for x in c], int(1.3 * SR)), a + 1, .85); add(s, clap2[int(.7 * SR):int(4 * SR)], a + 1, cl); add(s, punch, a + 1.5, .5)
    for k, x in enumerate(mel): add(m, pluck(x + 12, .3, .14, k * .4 - .4), a + 1.5 + k * .25)
    swish(a + 6, .45)
# 18-20 s: who is number 1. No kick, only the drum roll, the heartbeat and the rise
add(s, boom, 36, .8); rolls(36, 4, .95); rise(40, 4, .34); add(m, bass(33, 4 * B - 900), 36, .7)
for k in range(4): add(d, SUB(.4), 36 + k, .5)
for k in range(16): add(d, C, 36 + k / 4, .1 + .045 * k)
# 20-25 s: the champion
add(s, whoosh, 41 - .3 * SR / B, .3); slam(41, 1.15); add(s, boom, 41, .6); add(s, crash, 41, .8); add(s, cheer, 41, .75); add(s, shim, 42, .35); groove(41, 50)
harm([(Ff, 41, 2), (Cc, 43, 2), (Dm, 45, 2), (Bb, 47, 3)], 4200)
for a, l, c in ((41, 1.9, Ff), (43, 1.9, Cc), (45, 1.9, Dm), (47, 2.8, Bb)): add(m, brass([x + 12 for x in c] + [c[0]], int(l * B)), a, 1.05)
for k in range(36): add(m, pluck([77, 81, 84, 89][k % 4] + (12 if k % 8 > 3 else 0), .14, .09, (-1) ** k * .6), 41 + k / 4)
swish(50, .5)
# 25-30 s: the podium rises 3, 2, 1, then the last chord rings out
groove(50, 56); harm([(Bb, 50, 2), (Cc, 52, 2)], 3600); slam(50, .8)
for k, g in ((51, .6), (52, .7), (53, .95)): slam(k, g)
add(s, crash, 53, .7); add(s, cheer[int(4 * SR):], 52, .55); add(m, brass([70, 74, 77], 2 * B), 50, .9); add(m, brass([72, 76, 79], int(1 * B)), 52, .9)
add(m, brass([77, 81, 84, 65], int(4.6 * B)), 53, 1.1); add(m, chord(Ff + [72, 77], int(6 * B), 4200, 1.5), 53, 1.4); harm([(Ff, 54, 2)], 3600); add(s, hit, 56, .6); add(d, SUB(1.2), 56, .8); add(m, bass(29, int(3 * B)), 56, .8); add(s, shim, 56, .35)

g = np.ones(len(m))                         # the music ducks a little under every kick
for k in range(56):
    if 36 <= k < 41: continue
    a = k * B; t = np.arange(B) / SR; g[a:a + B] = 1 - .55 * np.exp(-t / .11)
x = (m * g[:, None] + d * .9 + s * .8)[:N]
from scipy.ndimage import maximum_filter1d, uniform_filter1d
x *= .78; p = np.abs(x).max(1); w = 480; r = np.minimum(1, .84 / np.maximum(1e-6, maximum_filter1d(p, 2 * w + 1))); x *= uniform_filter1d(r, w)[:, None]
x *= np.clip((N - np.arange(N)) / SR / 1.3, 0, 1)[:, None] ** 1.2
raw = sys.argv[3] + '.f32'; x.astype('<f4').tofile(raw)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '192k', sys.argv[3]], check=True); os.remove(raw)
