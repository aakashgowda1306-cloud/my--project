#!/usr/bin/env python3
"""Original score for the reel ("Still Waters"): A minor, 60 BPM, one 4/4 bar per
countdown chapter so every chord change lands on a cut.

  intro  0.0-2.2   piano pickup notes + shimmer
  03     2.2-6.2   Am   - sparse piano arpeggio, low drone
  02     6.2-10.2  F    - arpeggio + string pad enters
  01     10.2-14.2 C|G  - 16th-note arpeggio, heartbeat pulse, string swell
  finale 14.2-18.5 Am(add9) - full pad, piano melody E5 C5 B4 A4, ring out

Usage: python3 make_song.py song.wav [sfx.wav out_mix.wav]
"""
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
DUR = 18.5
BEAT = 1.0                 # 60 BPM
T0 = 2.2                   # downbeat of the first chapter
n = int(SR * DUR)
L = np.zeros(n); R = np.zeros(n)
rng = np.random.default_rng(21)

NOTE = {"C": -9, "D": -7, "E": -5, "F": -4, "G": -2, "A": 0, "B": 2}
def hz(name):              # e.g. "A4", "C#5"
    p, o = name[:-1], int(name[-1])
    semi = NOTE[p[0]] + (1 if "#" in p else 0) + 12 * (o - 4)
    return 440.0 * 2 ** (semi / 12)


def add(buf_l, buf_r, start, sig, pan=0.0):
    i0 = int(start * SR)
    if i0 >= n:
        return
    m = min(len(sig), n - i0)
    gl, gr = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
    buf_l[i0:i0 + m] += sig[:m] * gl
    buf_r[i0:i0 + m] += sig[:m] * gr


def piano(f, vel=0.5, length=4.0):
    m = int(length * SR); t = np.arange(m) / SR
    B = 0.0004
    out = np.zeros(m)
    for k in range(1, 11):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 16000:
            break
        decay = 0.55 + 0.45 * k + f / 700
        out += (1 / k ** 1.15) * np.exp(-t * decay) * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28))
    out += 0.4 * np.sin(2 * np.pi * f * t) * np.exp(-t * 0.35)       # long body
    att = 1 - np.exp(-t / 0.003)
    hammer = rng.standard_normal(m) * np.exp(-t * 90) * 0.04
    rel = np.clip((length - t) / 0.25, 0, 1)
    sig = (out * att + hammer) * rel
    # soften brightness with velocity
    sos = signal.butter(1, 1800 + 5000 * vel, fs=SR, output="sos")
    return signal.sosfilt(sos, sig) * vel * 0.22


def pad(freqs, start, length, level=0.05, attack=1.4, release=1.5, bright=1600):
    m = int(length * SR); t = np.arange(m) / SR
    sig = np.zeros(m)
    for f in freqs:
        for det in (-0.09, 0.0, 0.11):
            fd = f * 2 ** (det / 12)
            ph = rng.uniform(0, 6.28)
            for k in range(1, 14):                   # band-limited saw
                if fd * k > 12000:
                    break
                sig += np.sin(2 * np.pi * fd * k * t + ph * k) / k
    sig *= 1 + 0.06 * np.sin(2 * np.pi * 5.2 * t)    # gentle vibrato-ish tremolo
    env = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((length - t) / release, 0, 1)
    sos = signal.butter(2, bright, fs=SR, output="sos")
    return signal.sosfilt(sos, sig * env) * level / max(1, len(freqs))


def sub(f, length, level=0.25, attack=0.02, decay=1.2):
    m = int(length * SR); t = np.arange(m) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)
    env = (1 - np.exp(-t / attack)) * np.exp(-t / decay) * np.clip((length - t) / 0.3, 0, 1)
    return s * env * level


def heartbeat(level=0.5):
    m = int(0.5 * SR); t = np.arange(m) / SR
    f = 48 + 30 * np.exp(-t * 25)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    return s * level


# ---- intro: pickup notes + high shimmer ---------------------------------
add(L, R, 0.2, piano(hz("A3"), 0.35, 4.0), -0.2)
add(L, R, 1.2, piano(hz("E4"), 0.33, 4.0), 0.2)
sh = pad([hz("E5"), hz("A5")], 0.0, 2.6, level=0.018, attack=1.2, release=0.8, bright=5000)
add(L, R, 0.0, sh, 0.0)

# ---- chapter bars -------------------------------------------------------
bars = [
    # (start, chord pad, bass, arpeggio notes, step)
    (T0,       None,                         "A1", ["A3", "E4", "A4", "C5", "B4", "A4", "E4", "C4"], 0.5),
    (T0 + 4,   ["F3", "A3", "C4"],           "F1", ["F3", "C4", "A4", "C5", "A4", "F4", "C4", "A3"], 0.5),
    (T0 + 8,   ["C3", "E3", "G3"],           "C2", ["C4", "G4", "C5", "E5", "C5", "G4", "E4", "G4"], 0.25),
    (T0 + 10,  ["G2", "B2", "D3"],           "G1", ["B3", "D4", "G4", "B4", "D5", "B4", "G4", "D4"], 0.25),
]
for bi, (st, chord, bass, arp, step) in enumerate(bars):
    span = 4.0 if bi < 2 else 2.0
    steps = int(span / step)
    for k in range(steps):
        note = arp[k % len(arp)]
        vel = 0.42 + 0.12 * (k % 4 == 0) + 0.04 * bi
        pan = -0.35 + 0.7 * ((k % len(arp)) / (len(arp) - 1))
        add(L, R, st + k * step, piano(hz(note), vel, 3.0), pan)
    add(L, R, st, piano(hz(bass[:-1] + str(int(bass[-1]) + 1)), 0.55, 4.5), 0.0)
    add(L, R, st, sub(hz(bass), span + 0.4, level=0.22, decay=2.5), 0.0)
    if chord:
        chord = [hz(c) for c in chord]
        p = pad(chord, st - 0.3, span + 1.4, level=0.07 + 0.03 * bi, attack=1.0 if bi < 2 else 0.6,
                release=1.0, bright=1400 + 400 * bi)
        add(L, R, st - 0.3, p * 0.9, -0.3)
        add(L, R, st - 0.3, pad(chord, st - 0.3, span + 1.4, level=0.07 + 0.03 * bi, bright=1400 + 400 * bi), 0.3)

# heartbeat pulse through chapter 01
for k in range(4):
    b = T0 + 8 + k
    add(L, R, b, heartbeat(0.42), 0.0)
    add(L, R, b + 0.22, heartbeat(0.26), 0.0)

# rising string swell into the finale
sw_len = 4.2
m = int(sw_len * SR); t = np.arange(m) / SR
swell = pad([hz("A3"), hz("E4"), hz("A4")], 0, sw_len, level=0.16, attack=sw_len * 0.9, release=0.15, bright=2600)
swell *= np.clip(t / sw_len, 0, 1) ** 2
add(L, R, T0 + 8, swell, 0.0)

# ---- finale: Am(add9) -------------------------------------------------
TF = T0 + 12
fin_len = DUR - TF
big = pad([hz(x) for x in ("A2", "E3", "A3", "C4", "E4", "B4")],
          0, fin_len, level=0.20, attack=0.5, release=2.6, bright=2200)
add(L, R, TF, big * 0.9, -0.25)
add(L, R, TF, big * 0.9, 0.25)
add(L, R, TF, sub(hz("A1"), fin_len, level=0.32, decay=3.5), 0.0)
add(L, R, TF, piano(hz("A2"), 0.65, fin_len), 0.0)
add(L, R, TF, piano(hz("A3"), 0.5, fin_len), -0.1)
for k, (note, vel) in enumerate((("E5", 0.62), ("C5", 0.52), ("B4", 0.50), ("A4", 0.58))):
    add(L, R, TF + 0.5 + k * 0.75, piano(hz(note), vel, fin_len), 0.15)
add(L, R, TF + 0.5 + 3 * 0.75, piano(hz("E4"), 0.35, fin_len - 2.5), -0.2)


# ---- piano accents as each image comes up ------------------------------
ACCENTS = {2.2: ("A4", "C5", "E5", "A5"), 6.2: ("F4", "A4", "C5", "F5"),
           10.2: ("C5", "E5", "G5", "C6"), 14.2: ("A4", "B4", "E5", "A5")}
for ta, notes in ACCENTS.items():
    for j, nn in enumerate(notes):
        # slight strum, bright velocity, spread across the stereo field
        add(L, R, ta + 0.012 * j, piano(hz(nn), 0.78, 3.5), -0.45 + 0.3 * j)


# ---- reverb (Schroeder: parallel combs + series allpasses) -------------
def schroeder(x, seed_off=0):
    combs = [(1557, 0.80), (1617, 0.79), (1491, 0.81), (1422, 0.80), (1277, 0.78), (1356, 0.79)]
    y = np.zeros_like(x)
    for d, g in combs:
        d = int((d + seed_off) * SR / 44100)
        a = np.zeros(d + 1); a[0] = 1; a[-1] = -g
        y += signal.lfilter([1], a, x)
    y /= len(combs)
    for d, g in ((225, 0.7), (556, 0.7), (441, 0.7)):
        d = int((d + seed_off) * SR / 44100)
        b = np.zeros(d + 1); b[0] = -g; b[-1] = 1
        a = np.zeros(d + 1); a[0] = 1; a[-1] = -g
        y = signal.lfilter(b, a, y)
    sos = signal.butter(1, 4500, fs=SR, output="sos")
    return signal.sosfilt(sos, y)

wetL, wetR = schroeder(L, 0), schroeder(R, 23)
L = L * 0.78 + wetL * 0.55
R = R * 0.78 + wetR * 0.55

tt = np.arange(n) / SR
master = np.clip(tt / 0.15, 0, 1) * np.clip((DUR - tt) / 1.0, 0, 1)
from reveal_automation import reveal_envelope
gain, _ = reveal_envelope(n, SR)
song = np.stack([L, R], 1) * (master * gain)[:, None]
song /= np.max(np.abs(song)) / 0.8
wavfile.write(sys.argv[1], SR, (song * 32767).astype(np.int16))
print("song ok")

# ---- optional: mix with the sound-design stem ---------------------------
if len(sys.argv) >= 4:
    sr2, sfx = wavfile.read(sys.argv[2])
    assert sr2 == SR
    sfx = sfx.astype(np.float64) / 32768
    m = min(len(sfx), n)
    mix = song[:m] * 0.85 + sfx[:m] * 0.42
    mix = np.tanh(mix * 1.15)
    mix /= np.max(np.abs(mix)) / 0.89
    wavfile.write(sys.argv[3], SR, (mix * 32767).astype(np.int16))
    print("mix ok")
