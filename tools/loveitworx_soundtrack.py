#!/usr/bin/env python3
"""
Soundtrack for the LOVEITWORX showreel — 20 s, 120 BPM breakbeat in E minor.
Hits follow src/loveitworx.js (logo slam, UI clicks, typing, dance steps,
flip landing, headshots, word slams, CRT power-off).
Output: dist/loveitworx-soundtrack.wav

    python3 tools/loveitworx_soundtrack.py
"""
import os
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile

sys.path.insert(0, os.path.dirname(__file__))
import synth as S  # noqa: E402

DUR, B, BAR = 20.0, 0.5, 2.0
S.init(DUR, seed=2026)
SR, tt, place, note = S.SR, S.tt, S.place, S.note
rng = np.random.default_rng(7)
KICKS = []


def K(t, g=1.0, pitch=1.0, length=0.45, duck=True):
    place(S.kick(g, pitch, length), t)
    if duck:
        KICKS.append(t)


def snare(g=1.0):
    t = tt(0.3)
    return (S.bp(rng.standard_normal(len(t)), 1200, 8000) * np.exp(-t * 16) * 0.8 + np.sin(2 * np.pi * 185 * t) * np.exp(-t * 22) * 0.7) * g


def scratch(length=0.35, g=1.0):
    """vinyl scratch: noise + saw through a resonant filter whose pitch wobbles"""
    t = tt(length)
    wob = np.abs(np.sin(2 * np.pi * (3.5 / length) * t * (1 + 0.6 * t / length)))
    f = 300 + 2600 * wob
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = S.lp(np.sign(np.sin(ph)) * 0.4 + rng.standard_normal(len(t)) * 0.25, 5000) * (0.3 + 0.7 * wob)
    return x * np.minimum(1, t / 0.005) * np.minimum(1, (length - t) / 0.02) * g


def gunshot(g=1.0):
    t = tt(0.35); n = rng.standard_normal(len(t))
    body = np.sin(2 * np.pi * np.cumsum(55 + 150 * np.exp(-t * 30)) / SR) * np.exp(-t * 14)
    x = S.bp(n, 900, 9000) * np.exp(-t * 45) * 0.9 + body * 1.2 + S.hp(n, 5000) * np.exp(-t * 400) * 0.5
    return np.tanh(x * 1.5) * g


def breakbeat(t0, bars=1, full=True):
    # classic syncopated break: K . . K | S . K . | . K K . | S . . .
    pat = {'k': [0, 3, 6, 9, 10], 's': [4, 12], 'g': [7, 15]}
    for b in range(bars):
        base = t0 + b * BAR
        for half in range(2):
            o = base + half * BAR / 2
            for st in pat['k']:
                K(o + st * B / 4, 0.95 if st == 0 else 0.75)
            for st in pat['s']:
                place(snare(0.85), o + st * B / 4, verb=0.2)
            for st in pat['g']:
                place(snare(0.22), o + st * B / 4, pan=0.2)
            for st in range(8):
                place(S.hat(0.32 if st % 2 else 0.18, open_=(st == 6)), o + st * B / 2, pan=-0.3)
        if full:
            for st in range(16):
                place(S.hat(0.12), base + st * B / 4 + B / 8, pan=0.35)


def bass(t0, notes, cutoff=700, g=0.5):
    for i, n in enumerate(notes):
        if n is None:
            continue
        t = tt(B * 0.45); f = note(n)
        x = S.lp(S.saw(f, t) + 0.8 * np.sin(np.pi * f * t), cutoff) * np.minimum(1, t / 0.004) * np.exp(-t * 6)
        place(x, t0 + i * B / 2, g, bus='music')


def pad(names, t0, length, g=0.26, cutoff=1200):
    xl, xr = S.pad([note(n) for n in names], length, g, cutoff)
    S.place_st(xl, xr, t0)


EM, CM, GM, DM = ['E3', 'G3', 'B3', 'D4'], ['C3', 'E3', 'G3', 'B3'], ['G2', 'B2', 'D3', 'Gb3'], ['D3', 'Gb3', 'A3', 'C4']
LINE = ['E2', None, 'E2', 'G2', None, 'E2', 'D2', None]

# ── 0–2 intro
pad(['E2', 'B2'], 0, 2.0, 0.2, 500)
for b in range(2):
    place(S.blip(note('E5'), note('E5'), 0.12, 0.25), b * B, verb=0.4)
    K(b * B, 0.5, 1.4, 0.2, duck=False)
place(scratch(0.4, 0.5), 0.55)
place(S.reverse_swell(0.4, 0.4), 1.0 - 0.4)
K(1.0, 1.2, 0.85); place(S.boom(0.9, 1.2), 1.0, verb=0.3); place(S.crash(0.5, 1.5), 1.0)
place(S.stab([note(n) for n in EM], 0.9, 0.7, 2600), 1.0, bus='music', verb=0.4)
for i in range(3):
    place(S.blip(900 + i * 300, 1300 + i * 300, 0.06, 0.18), 1.15 + i * 0.04)
place(S.whoosh(0.25, 400, 7000, 0.45, shape='rise'), 1.75)

# ── 2–8 web (light break, UI sound design)
for bar, ch in zip(range(1, 4), [EM, CM, GM]):
    t0 = bar * BAR
    breakbeat(t0, 1, full=False)
    bass(t0, LINE, 500 + bar * 100, 0.4)
    pad(ch, t0, BAR, 0.22, 1200)
for i in range(12):                     # sitemap nodes popping
    place(S.blip(700 + i * 60, 1000 + i * 60, 0.04, 0.12), 2.15 + i * 0.07, pan=-0.6 + i * 0.1)
place(S.whoosh(0.55, 300, 8000, 0.4, shape='rise'), 3.45)
for i in range(4):                      # colour swatches
    place(S.pluck(note(['E5', 'G5', 'B5', 'E6'][i]), 0.18, 9, 0.4, 6000, 'sine'), 4.6 + i * 0.07, pan=-0.5 + i * 0.3)
place(S.whoosh(0.45, 600, 4000, 0.3, q=2, shape='swell'), 4.5)  # wireframe → design
place(S.whoosh(0.25, 3000, 600, 0.35, shape='decay'), 5.75)
for i in range(70):                     # typing
    place(S.tick(0.1 + 0.05 * (i % 3 == 0), 2200 + (i % 5) * 300), 6.25 + i * 0.016 + rng.random() * 0.006, pan=-0.4)
for i in range(9):
    place(S.tick(0.09, 1700), 6.5 + i * 0.09, pan=0.4)
place(S.bell(note('B5'), 0.2, 1.0), 7.35, verb=0.4); place(S.bell(note('E6'), 0.16, 1.0), 7.42, verb=0.4)
place(S.whoosh(0.25, 300, 6000, 0.5, shape='rise'), 7.75)

# ── 8–14 breaking (full break, scratches, bass)
for bar, ch in zip(range(4, 7), [EM, CM, DM]):
    t0 = bar * BAR
    breakbeat(t0, 1, full=True)
    bass(t0, LINE, 900, 0.5)
    pad(ch, t0, BAR, 0.25, 1600)
    place(scratch(0.32, 0.45), t0 + 3.5 * B, pan=0.3)
place(S.reverse_swell(0.5, 0.4), 8.0 - 0.5)
K(8.0, 1.1, 0.85); place(S.crash(0.45, 1.2), 8.0)
for b in range(8):                       # toprock steps
    place(S.lp(S.kick(0.25, 2.2, 0.08), 1200), 8.0 + 0.1 + b * B / 2, pan=(-1) ** b * 0.2)
for i in range(8):                       # footwork 6-step: one scuff per step landing
    place(S.hp(rng.standard_normal(int(0.07 * SR)), 2200) * np.exp(-tt(0.07) * 40) * 0.24, 10.0 + i * B / 2 + 0.2, pan=np.sin(i) * 0.5)
for i in range(9):                       # rabbit hops
    place(S.lp(S.kick(0.4, 2.0, 0.1), 900), 12.0 + i * B / 2)
place(S.whoosh(0.4, 400, 6000, 0.5, q=2, shape='swell'), 13.35)   # flip
place(S.boom(0.7, 0.8), 13.78, verb=0.3); K(13.78, 0.9, 0.9, 0.3)

# ── 14–16 FPS
breakbeat(14.0, 1, full=True)
bass(14.0, ['E2', 'E2', None, 'E2', 'G2', None, 'E2', 'B1'], 1100, 0.45)
pad(EM, 14.0, BAR, 0.2, 900)
for ts in [0.35, 0.6, 0.85, 1.1, 1.35, 1.6]:
    place(gunshot(0.8), 14.0 + ts, pan=0.2, verb=0.15)
    place(S.bell(note('E7'), 0.12, 0.3), 14.0 + ts + 0.02)
    place(S.whoosh(0.12, 4000, 1500, 0.15, q=1.5, shape='decay'), 14.0 + ts - 0.2)

# ── 16–18 BUILD. BREAK. FRAG.
for i, t in enumerate([16.0, 16.5, 17.0]):
    K(t, 1.2, 0.85); place(S.boom(0.8 + 0.15 * i, 0.9), t, verb=0.25)
    place(S.stab([note(n) for n in [EM, CM, DM][i]], 0.45, 0.6, 3000), t, bus='music', verb=0.3)
place(scratch(0.25, 0.5), 16.25); place(scratch(0.25, 0.5), 16.75)
for c in [3.0, 3.125, 3.25, 3.375, 3.5, 3.625, 3.75, 3.875]:
    K(16.0 + c * B, 0.6, 1.2, 0.1)
    place(S.hp(rng.standard_normal(int(0.04 * SR)), 1500) * np.exp(-tt(0.04) * 60) * 0.35, 16.0 + c * B, pan=rng.uniform(-0.7, 0.7))
place(S.reverse_swell(0.5, 0.5), 18.0 - 0.5)

# ── 18–20 end
K(18.0, 1.2, 0.85, 0.6); place(S.boom(1.1, 2.0), 18.0, verb=0.4); place(S.crash(0.7, 2.2), 18.0)
xl, xr = S.pad([note(n) for n in ['E3', 'G3', 'B3', 'D4', 'Gb4']], 1.6, 0.36, 1800); S.place_st(xl, xr, 18.0)
for i in range(10):
    place(S.tick(0.2, 1500 + i * 120), 18.05 + i * 0.03, pan=-0.6 + i * 0.13)
tc = 18.0 + 3.1 * B
place(S.tick(0.6, 900), tc)
t = tt(0.3)
place(np.sin(2 * np.pi * np.cumsum(1400 * np.exp(-t * 14) + 40) / SR) * np.exp(-t * 6), tc, 0.45)
place(S.blip(1800, 1700, 0.12, 0.12), tc + 0.24, verb=0.5)

# ── master
N = S.N
duck = np.ones(N)
for kt in KICKS:
    i = int(kt * SR); n = min(N - i, int(B * SR))
    if n > 0:
        x = np.arange(n) / SR
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - 0.65 * np.exp(-x * 10))
L = S.L + S.music_L * duck
R = S.R + S.music_R * duck
irl = int(1.6 * SR); x = np.arange(irl) / SR
irL = S.lp(rng.standard_normal(irl) * np.exp(-x * 3.4), 6000); irR = S.lp(rng.standard_normal(irl) * np.exp(-x * 3.4), 6000)
irL /= np.sqrt(np.sum(irL ** 2)); irR /= np.sqrt(np.sum(irR ** 2))
vs = S.hp(S.verb_send, 250)
L = L + signal.fftconvolve(vs, irL)[:N] * 0.5
R = R + signal.fftconvolve(vs, irR)[:N] * 0.5
mix = np.stack([L, R]); mix = mix / (np.max(np.abs(mix)) + 1e-9) * 1.6
mix = np.tanh(mix) / np.tanh(1.6)
fo = int(0.12 * SR); mix[:, -fo:] *= np.linspace(1, 0, fo)
mix = mix / np.max(np.abs(mix)) * 0.93
out = os.path.join(os.path.dirname(__file__), '..', 'dist', 'loveitworx-soundtrack.wav')
wavfile.write(out, SR, (mix.T * 32767).astype(np.int16))
print('wrote', os.path.abspath(out))
