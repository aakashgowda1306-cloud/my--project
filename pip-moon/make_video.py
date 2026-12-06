#!/usr/bin/env python3
"""Pip Wants to Touch the Moon: a pixel-art YouTube Short / Reel made entirely in code.

Free tools that run on your own computer, with no GPU and no paid API:
  * Kokoro-82M (ONNX, runs on CPU) for the voices
  * NumPy for the chiptune music and sound effects
  * Pillow for the pixel-art animation and word-by-word captions
  * FFmpeg to encode the final 1080x1920 MP4

Usage:
  python make_video.py --models ./models
"""
from __future__ import annotations

import argparse
import math
import random
import subprocess
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent

# ----------------------------------------------------------------------------
# Script: edit these lines to make a new episode.
# (speaker, text, scene, pause_before_seconds)
# ----------------------------------------------------------------------------
SCRIPT = [
    ("narr", "This is Pip.", "intro", 0.5),
    ("narr", "Pip is a tiny robot with one big dream.", "intro", 0.3),
    ("pip", "One day, I'm going to touch the moon!", "dream", 0.4),
    ("narr", "So Pip built a rocket. Out of cardboard. And a lot of tape.", "build", 0.4),
    ("pip", "Three!", "countdown", 0.5),
    ("pip", "Two!", "countdown", 0.45),
    ("pip", "One!", "countdown", 0.45),
    ("pip", "Woohoo!", "launch", 1.0),
    ("narr", "Higher, and higher, and higher...", "launch", 0.5),
    ("pip", "Uh oh.", "fall", 0.7),
    ("narr", "The rocket never made it to space.", "fall", 0.3),
    ("narr", "But when Pip landed, the moon was waiting. Right there, in a puddle.", "puddle", 1.5),
    ("pip", "I touched the moon!", "touch", 0.9),
    ("narr", "Sometimes, your dream finds you.", "end", 0.6),
    ("narr", "Follow for more Pip!", "end", 0.3),
]
TAIL = 1.8  # seconds held on the end card

VOICES = {"narr": ("af_heart", 1.0), "pip": ("am_puck", 0.9)}
PIP_PITCH = 1.2  # raise Pip's voice so he sounds tiny

SR = 24000
FPS = 30
LW, LH, SCALE = 108, 192, 10  # low-res pixel canvas, upscaled 10x -> 1080x1920
W, H = LW * SCALE, LH * SCALE
GROUND = 128

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
for cand in (
    FONT_PATH,
    "/Library/Fonts/Arial Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
):
    if Path(cand).exists():
        FONT_PATH = cand
        break


# ============================================================================
# Audio
# ============================================================================
def trim_silence(x: np.ndarray, thresh: float = 0.02, margin: float = 0.03) -> np.ndarray:
    idx = np.where(np.abs(x) > thresh * np.max(np.abs(x)))[0]
    if len(idx) == 0:
        return x
    m = int(margin * SR)
    return x[max(0, idx[0] - m): min(len(x), idx[-1] + m)]


def pitch_up(x: np.ndarray, factor: float) -> np.ndarray:
    n = int(len(x) / factor)
    y = np.interp(np.arange(n) * factor, np.arange(len(x)), x)
    t = np.arange(n) / SR
    return y * (0.88 + 0.12 * np.sin(2 * np.pi * 32 * t))  # slight robot buzz


def synth_voices(models: Path, cache: Path) -> list[dict]:
    from kokoro_onnx import Kokoro
    import soundfile as sf

    kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
    cache.mkdir(parents=True, exist_ok=True)
    lines, t = [], 0.0
    for i, (who, text, scene, pause) in enumerate(SCRIPT):
        voice, speed = VOICES[who]
        wav = cache / f"line_{i:02d}.wav"
        if wav.exists():
            audio, sr = sf.read(wav, dtype="float32")
        else:
            audio, sr = kokoro.create(text, voice=voice, speed=speed, lang="en-us")
            audio = np.asarray(audio, dtype=np.float32)
            if sr != SR:
                audio = np.interp(np.arange(int(len(audio) * SR / sr)) * sr / SR,
                                  np.arange(len(audio)), audio).astype(np.float32)
            audio = trim_silence(audio)
            if who == "pip":
                audio = pitch_up(audio, PIP_PITCH).astype(np.float32)
            sf.write(wav, audio, SR)
        t += pause
        dur = len(audio) / SR
        lines.append(dict(i=i, who=who, text=text, scene=scene, pre=pause,
                          start=t, end=t + dur, audio=audio))
        print(f"  [{t:6.2f}s] {who:4s} {text}")
        t += dur
    return lines


def build_timeline(lines):
    scenes = {}
    for ln in lines:
        s = ln["scene"]
        if s not in scenes:
            scenes[s] = [ln["start"] - ln["pre"], None]
    names = list(scenes)
    total = lines[-1]["end"] + TAIL
    for a, b in zip(names, names[1:] + [None]):
        scenes[a][1] = scenes[b][0] if b else total
    return {k: tuple(v) for k, v in scenes.items()}, names, total


def word_times(ln):
    """Approximate per-word timing by spreading the line's duration by word length."""
    words = ln["text"].split()
    weights = np.array([len(w.strip(",.!?")) + 1.5 for w in words], dtype=float)
    edges = np.concatenate([[0], np.cumsum(weights)]) / weights.sum()
    span = ln["end"] - ln["start"]
    return [(w, ln["start"] + edges[k] * span, ln["start"] + edges[k + 1] * span)
            for k, w in enumerate(words)]


def tone(freq0, freq1, dur, kind="sine", decay=8.0, vol=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.linspace(freq0, freq1, n)
    phase = 2 * np.pi * np.cumsum(f) / SR
    if kind == "sine":
        w = np.sin(phase)
    elif kind == "square":
        w = np.where((phase / (2 * np.pi)) % 1 < 0.25, 1.0, -1.0)
    else:  # triangle
        w = 2 * np.abs(2 * ((phase / (2 * np.pi)) % 1) - 1) - 1
    env = np.exp(-t * decay) * np.minimum(1, t / 0.005)
    return (w * env * vol).astype(np.float32)


def noise(dur, smooth=1, vol=0.3, seed=0):
    rng = np.random.default_rng(seed)
    x = rng.standard_normal(int(dur * SR) + smooth)
    if smooth > 1:
        x = np.convolve(x, np.ones(smooth) / smooth, mode="valid") * math.sqrt(smooth)
    return (x[: int(dur * SR)] * vol).astype(np.float32)


def add(buf, clip, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    clip = clip[: len(buf) - i]
    buf[i: i + len(clip)] += clip


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def chiptune(total):
    bpm = 96
    eighth = 60 / bpm / 2
    chords = [(72, 76, 79, 84), (69, 72, 76, 81), (65, 69, 72, 77), (67, 71, 74, 79)]
    bass = [48, 45, 41, 43]
    pattern = [0, 1, 2, 3, 2, 1, 0, 1]
    buf = np.zeros(int(total * SR) + SR, dtype=np.float32)
    step, t = 0, 0.0
    while t < total:
        bar = (step // 8) % 4
        note = chords[bar][pattern[step % 8]]
        add(buf, tone(midi(note), midi(note), eighth * 1.6, "square", decay=7, vol=0.18), t)
        if step % 4 == 0:
            add(buf, tone(midi(bass[bar]), midi(bass[bar]), eighth * 4, "triangle", decay=1.5, vol=0.35), t)
        if step % 2 == 1:
            add(buf, noise(0.03, 1, 0.05, seed=step) * np.linspace(1, 0, int(0.03 * SR)), t)
        step += 1
        t += eighth
    k = 4  # soften the square wave a touch
    return np.convolve(buf, np.ones(k) / k, mode="same")[: int(total * SR)]


def smooth_curve(x, sec):
    k = max(1, int(sec * SR))
    return np.convolve(x, np.ones(k) / k, mode="same")


def mix_audio(lines, scenes, total, build_events):
    n = int(total * SR)
    voice = np.zeros(n, dtype=np.float32)
    for ln in lines:
        add(voice, ln["audio"] * 0.9, ln["start"])

    # Music, ducked under the voice and dropped out while the rocket falls.
    music = chiptune(total)
    speaking = np.zeros(n, dtype=np.float32)
    for ln in lines:
        speaking[int(ln["start"] * SR): int(ln["end"] * SR)] = 1
    gain = 0.55 - 0.3 * smooth_curve(speaking, 0.25)
    fall0, fall1 = scenes["fall"]
    mute = np.ones(n, dtype=np.float32)
    mute[int(fall0 * SR): int((fall1 + 1.2) * SR)] = 0
    gain *= smooth_curve(mute, 0.6)
    fade = np.ones(n, dtype=np.float32)
    fade[-int(1.2 * SR):] = np.linspace(1, 0, int(1.2 * SR))
    music = music * gain * fade

    sfx = np.zeros(n, dtype=np.float32)
    # build: a pop for each piece, a "rrrip" for each strip of tape
    for kind, t in build_events:
        if kind == "tape":
            add(sfx, noise(0.11, 3, 0.25, seed=int(t * 100)) * np.linspace(1, 0.2, int(0.11 * SR)), t)
        else:
            add(sfx, tone(500, 1100, 0.09, "square", decay=20, vol=0.25), t)
    # countdown beeps
    cd = [ln for ln in lines if ln["scene"] == "countdown"]
    for k, ln in enumerate(cd):
        f = 1320 if k == len(cd) - 1 else 880
        add(sfx, tone(f, f, 0.2, "sine", decay=10, vol=0.35), ln["start"] - 0.05)
    # launch rumble + whoosh
    l0, l1 = scenes["launch"]
    dur = l1 - l0
    rumble = noise(dur, 60, 0.12, seed=7)
    env = np.minimum(1, np.arange(len(rumble)) / (0.3 * SR)) * np.linspace(1, 0.3, len(rumble))
    add(sfx, rumble * env, l0)
    add(sfx, tone(150, 700, 2.5, "sine", decay=0.6, vol=0.15), l0 + 0.6)
    # fall: engine sputters, then a slide whistle
    for k, dt in enumerate((0.0, 0.22, 0.5)):
        add(sfx, noise(0.12, 40, 0.8, seed=30 + k) * np.linspace(1, 0, int(0.12 * SR)), fall0 + dt)
    uh = next(ln for ln in lines if ln["scene"] == "fall")
    wl = 2.2
    tt = np.arange(int(wl * SR)) / SR
    f = np.linspace(1500, 260, len(tt)) * (1 + 0.02 * np.sin(2 * np.pi * 6 * tt))
    whistle = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.16 * np.minimum(1, tt / 0.05)
    add(sfx, whistle.astype(np.float32), uh["end"] + 0.15)
    # landing thud + boing when Pip pops out
    p0 = scenes["puddle"][0]
    add(sfx, tone(140, 45, 0.35, "sine", decay=9, vol=0.8), p0 + 0.55)
    add(sfx, noise(0.2, 30, 0.6, seed=40) * np.linspace(1, 0, int(0.2 * SR)), p0 + 0.55)
    add(sfx, tone(300, 800, 0.18, "triangle", decay=6, vol=0.3), p0 + 0.95)
    # touch: bloop + sparkle chime
    t0 = scenes["touch"][0] + 0.45
    add(sfx, tone(260, 900, 0.22, "sine", decay=6, vol=0.45), t0)
    for k, m in enumerate((84, 88, 91, 96)):
        add(sfx, tone(midi(m), midi(m), 0.6, "sine", decay=5, vol=0.12), t0 + 0.15 + k * 0.09)
    e0 = scenes["end"][0]
    for k, m in enumerate((79, 84, 88, 91, 96)):
        add(sfx, tone(midi(m), midi(m), 0.5, "sine", decay=5, vol=0.08), e0 + 0.2 + k * 0.07)

    out = voice + music * 0.5 + sfx
    out /= max(1e-6, np.max(np.abs(out))) / 0.95
    return out


def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ============================================================================
# Pixel art
# ============================================================================
PAL = {
    "k": (34, 32, 52), "w": (214, 222, 236), "g": (150, 160, 184), "s": (22, 34, 58),
    "r": (255, 80, 90), "R": (120, 40, 50), "o": (255, 170, 60), "O": (120, 80, 40),
    "d": (90, 96, 120),
}
EYE = (110, 240, 255)
PIP_MAP = [
    "........r........",
    ".......rrr.......",
    "........k........",
    "........k........",
    "..kkkkkkkkkkkkk..",
    ".k" + "w" * 13 + "k.",
    ".kw" + "s" * 11 + "wk.",
    ".kw" + "s" * 11 + "wk.",
    ".kw" + "s" * 11 + "wk.",
    ".kw" + "s" * 11 + "wk.",
    ".kw" + "s" * 11 + "wk.",
    ".kw" + "s" * 11 + "wk.",
    ".kg" + "w" * 11 + "gk.",
    "..kkkkkkkkkkkkk..",
    "....kdddddddk....",
    "...kkkkkkkkkkk...",
    "...kwwwwwwwwgk...",
    "...kwwwoowwwgk...",
    "...kwwwoowwwgk...",
    "...kwwwwwwwwgk...",
    "...kggggggggkk...",
    "...kkkkkkkkkkk...",
    "....kdk...kdk....",
    "....kdk...kdk....",
    "...kkdk...kdkk...",
    "...kkkk...kkkk...",
]
OX = 3  # sprite margin for arms
PIP_W, PIP_H = 17 + 2 * OX, 26

ARMS = {
    "down": [(2, 17), (1, 18), (1, 19)],
    "up": [(2, 16), (1, 15), (0, 14), (0, 13)],
    "out": [(2, 17), (1, 17), (0, 17), (-1, 17)],
    "reach": [(2, 18), (1, 19), (0, 20), (-1, 21)],
    "work": [(2, 17), (1, 16), (0, 16), (-1, 15)],
}


def pip_sprite(t, mood="normal", look=0, arm_l="down", arm_r="down", lights=True):
    img = Image.new("RGBA", (PIP_W, PIP_H), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(PIP_MAP):
        for x, c in enumerate(row):
            if c == ".":
                continue
            if c == "r" and not (lights and (t * 2) % 1 < 0.6):
                c = "R"
            if c == "o" and not (lights and (t * 1.3) % 1 < 0.7):
                c = "O"
            px[x + OX, y] = PAL[c] + (255,)

    def e(x, y, col=EYE):
        px[x + OX + look, y] = col + (255,)

    blink = mood == "normal" and (t % 3.1) < 0.12
    if mood == "happy":
        for cx in (6, 10):
            e(cx, 7); e(cx - 1, 8); e(cx + 1, 8)
        e(7, 10); e(8, 11); e(9, 10)
    elif mood == "surprised":
        for cx in (5, 10):
            for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (0, 2), (1, 2)):
                e(cx + dx, 7 + dy)
        e(8, 10); e(8, 11)
    elif mood == "worried":
        e(5, 7); e(11, 7)
        for cx in (5, 10):
            e(cx, 8); e(cx + 1, 8); e(cx, 9); e(cx + 1, 9)
        e(7, 11); e(8, 10); e(9, 11)
    elif blink:
        for cx in (5, 10):
            e(cx, 9); e(cx + 1, 9)
    else:
        for cx in (5, 10):
            for dy in range(3):
                e(cx, 7 + dy); e(cx + 1, 7 + dy)

    def arm(pts, mirror):
        for k, (x, y) in enumerate(pts):
            ax = OX + x if not mirror else OX + 16 - x
            col = PAL["k"] if k == len(pts) - 1 else PAL["g"]
            if 0 <= ax < PIP_W and 0 <= y < PIP_H:
                px[ax, y] = col + (255,)

    arm(ARMS[arm_l], False)
    arm(ARMS[arm_r], True)
    return img


def draw_pip(frame, x, y, t, **kw):
    spr = pip_sprite(t, **kw)
    frame.paste(spr, (int(x) - PIP_W // 2, int(y) - PIP_H), spr)


CARD = (198, 150, 98)
CARD_D = (160, 116, 72)
TAPE = (236, 232, 205)
CONE = (255, 140, 40)
ROCKET_PIECES = ["box_b", "box_m", "box_t", "fins", "nozzle", "nose", "window"]
TAPES = [((4, 22), (19, 14)), ((4, 33), (19, 27)), ((4, 45), (19, 38)), ((4, 26), (19, 31)),
         ((4, 14), (19, 20)), ((4, 38), (19, 44)), ((9, 12), (14, 47)), ((3, 35), (20, 36))]
RX, RY = 53, 50  # rocket sprite origin inside its layer
LAYER = (130, 130)
RC = (65, 77)  # rotation center inside the layer (middle of the rocket)


def rocket_layer(pieces=None, tapes=8, offsets=None, flame=0.0, pip_mood=None, t=0.0, rng=None):
    """pieces: names to draw; offsets: name -> y offset for the drop-in animation."""
    pieces = ROCKET_PIECES if pieces is None else pieces
    offsets = offsets or {}
    img = Image.new("RGBA", LAYER, (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = PAL["k"]

    def P(x, y, name):
        return (x + RX, y + RY + offsets.get(name, 0))

    if "fins" in pieces:
        for poly in ([(3, 36), (-3, 50), (-3, 53), (3, 47)], [(20, 36), (26, 50), (26, 53), (20, 47)]):
            d.polygon([P(x, y, "fins") for x, y in poly], fill=(200, 70, 70), outline=k)
    if "nozzle" in pieces:
        d.rectangle([P(7, 48, "nozzle"), P(16, 52, "nozzle")], fill=(110, 110, 130), outline=k)
    for name, y0 in (("box_b", 36), ("box_m", 24), ("box_t", 12)):
        if name in pieces:
            d.rectangle([P(3, y0, name), P(20, y0 + 11, name)], fill=CARD, outline=k)
            d.rectangle([P(16, y0 + 1, name), P(19, y0 + 10, name)], fill=CARD_D)
            d.line([P(4, y0 + 2, name), P(15, y0 + 2, name)], fill=CARD_D)
    if "box_m" in pieces:  # marker-drawn star
        for x, y in ((10, 28), (9, 29), (10, 29), (11, 29), (10, 30), (8, 29), (12, 29)):
            d.point(P(x, y, "box_m"), fill=(255, 220, 70))
    if "nose" in pieces:
        d.polygon([P(11, -2, "nose"), P(12, -2, "nose"), P(20, 11, "nose"), P(3, 11, "nose")],
                  fill=CONE, outline=k)
        d.line([P(7, 5, "nose"), P(16, 5, "nose")], fill=(250, 250, 250))
    if "window" in pieces:
        c = P(11, 18, "window")
        d.ellipse([c[0] - 4, c[1] - 4, c[0] + 4, c[1] + 4], fill=PAL["s"], outline=(200, 200, 215))
        if pip_mood:
            ey = c[1] - (0 if pip_mood != "worried" else -1)
            if pip_mood == "happy":
                for ex in (c[0] - 2, c[0] + 2):
                    d.point((ex, ey - 1), fill=EYE); d.point((ex - 1, ey), fill=EYE); d.point((ex + 1, ey), fill=EYE)
            else:
                for ex in (c[0] - 2, c[0] + 1):
                    d.rectangle([ex, ey - 1, ex + 1, ey], fill=EYE)
    for (a, b) in TAPES[:tapes]:
        d.line([P(*a, "tape"), P(*b, "tape")], fill=TAPE, width=2)
    if flame > 0:
        rng = rng or random.Random(int(t * 60))
        L = int((8 + rng.randint(0, 7)) * flame)
        bx, by = 12 + RX, 53 + RY
        d.polygon([(bx - 4, by), (bx + 3, by), (bx, by + L)], fill=(255, 130, 40))
        d.polygon([(bx - 2, by), (bx + 1, by), (bx, by + int(L * 0.6))], fill=(255, 230, 120))
        d.line([(bx - 1, by), (bx, by + 2)], fill=(255, 255, 255))
    return img


def paste_rocket(frame, layer, cx, cy, angle=0.0):
    if angle:
        layer = layer.rotate(angle, resample=Image.NEAREST, center=RC)
    frame.paste(layer, (int(cx) - RC[0], int(cy) - RC[1]), layer)


def rocket_on_ground(bx, by):
    """Center of the rocket when its fins stand at (bx, by)."""
    return bx, by - (RY + 53 - RC[1])


# --- world -------------------------------------------------------------------
_r = random.Random(7)
STARS = [(_r.randrange(LW), _r.randrange(LH), _r.random() * 6.28, _r.random()) for _ in range(90)]
FIREFLIES = [(_r.randrange(LW), 112 + _r.randrange(30), _r.random() * 6.28) for _ in range(7)]
MOON_CRATERS = [(-4, -3, 2), (3, 2, 3), (-2, 5, 1), (5, -5, 1)]


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def clamp01(x):
    return max(0.0, min(1.0, x))


def ease(x):
    x = clamp01(x)
    return x * x * (3 - 2 * x)


def draw_sky(d, alt=0.0):
    top = lerp((16, 12, 44), (4, 3, 14), alt)
    bot = lerp((88, 52, 120), (18, 12, 50), alt)
    for y in range(0, LH, 8):
        d.rectangle([0, y, LW, y + 7], fill=lerp(top, bot, y / LH))


def draw_stars(d, t, scroll=0.0, streak=0):
    for x, y, ph, b in STARS:
        yy = int((y + scroll) % LH)
        tw = 0.5 + 0.5 * math.sin(t * 3 + ph)
        c = int(120 + 135 * tw * (0.4 + 0.6 * b))
        col = (c, c, min(255, c + 25))
        if streak >= 2:
            d.line([(x, yy), (x, yy - streak)], fill=col)
        else:
            d.point((x, yy), fill=col)
            if b > 0.85 and tw > 0.75:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    d.point((x + dx, yy + dy), fill=(c // 2, c // 2, c // 2 + 20))


def draw_moon(d, cx, cy, r):
    cx, cy, r = int(cx), int(cy), int(r)
    d.ellipse([cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4], fill=(70, 60, 120))
    d.ellipse([cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2], fill=(110, 96, 150))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(252, 242, 200))
    s = r / 12
    for x, y, rr in MOON_CRATERS:
        rr = max(1, int(rr * s))
        x, y = cx + int(x * s), cy + int(y * s)
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(226, 214, 170))


def draw_ground(d, t, gy=GROUND, fireflies=True):
    if gy >= LH:
        return
    # distant hills
    for x in range(LW):
        h = gy - 10 - int(6 * math.sin(x / 13 + 1) + 4 * math.sin(x / 7))
        d.line([(x, h), (x, gy)], fill=(40, 34, 84))
    # pine trees
    for tx, th in ((6, 24), (16, 16), (100, 20)):
        for k in range(th):
            half = (k * 5) // th + 1
            d.line([(tx - half, gy - th + k), (tx + half, gy - th + k)], fill=(22, 40, 50))
    d.rectangle([0, gy, LW, LH], fill=(34, 70, 58))
    for x in range(0, LW, 2):
        d.point((x, gy - (x // 2) % 2), fill=(52, 104, 78))
    for y in range(gy + 6, LH, 6):
        for x in range((y // 6) % 2 * 3, LW, 6):
            d.point((x, y), fill=(28, 58, 48))
    if fireflies:
        for fx, fy, ph in FIREFLIES:
            x = int(fx + 6 * math.sin(t * 0.7 + ph)) % LW
            y = int(fy + 3 * math.sin(t * 1.3 + ph * 2)) + gy - 128
            if math.sin(t * 2.2 + ph * 3) > 0.1:
                d.point((x, y), fill=(220, 255, 120))


PUDDLE = (34, 148, 19, 6)  # cx, cy, rx, ry


def draw_puddle(d, t, ripple_t=None):
    cx, cy, rx, ry = PUDDLE
    d.ellipse([cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1], fill=(26, 52, 50))
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(30, 26, 72))
    for k, (sx, sy) in enumerate(((-12, -2), (-6, 3), (9, -3), (13, 2))):
        if math.sin(t * 3 + k) > 0:
            d.point((cx + sx, cy + sy), fill=(200, 200, 230))
    wob = 0.0 if ripple_t is None else 2.5 * math.exp(-ripple_t * 1.5)
    mx, my = cx + 4, cy - 1
    for row in range(-3, 4):
        off = int(round(math.sin(t * 4 + row * 1.3) * (0.6 + wob)))
        half = int(5 * math.sqrt(max(0, 1 - (row / 3.6) ** 2)))
        d.line([(mx - half + off, my + row), (mx + half + off, my + row)], fill=(236, 226, 180))
    if ripple_t is not None:
        hx, hy = 47, 149
        for k in range(3):
            age = ripple_t - k * 0.25
            if 0 < age < 1.6:
                r = 2 + age * 12
                col = lerp((240, 240, 255), (30, 26, 72), age / 1.6)
                d.ellipse([hx - r, hy - r * 0.35, hx + r, hy + r * 0.35], outline=col)


def sparkle(d, x, y, size, col=(255, 240, 150)):
    x, y = int(x), int(y)
    d.point((x, y), fill=(255, 255, 255))
    for k in range(1, size + 1):
        for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
            d.point((x + dx, y + dy), fill=col)


def smoke(d, puffs):
    for x, y, r, fade in puffs:
        col = lerp((210, 205, 220), (70, 50, 110), fade)
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)


# ============================================================================
# Scenes (each draws the low-res frame for scene-local time st)
# ============================================================================
MOON = (80, 44, 12)


def scene_intro(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    draw_pip(f, 40, 140 - (1 if (t * 2) % 1 < 0.5 else 0), t, look=1)


def scene_dream(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    hop = int(abs(math.sin(st * 6)) * 3) if st < 1.0 else 0
    draw_pip(f, 40, 140 - hop, t, mood="happy", look=1, arm_r="up")
    for k in range(5):
        p = ((st * 0.6) + k / 5) % 1
        x = 50 + (MOON[0] - 50) * p
        y = 112 + (MOON[1] + 12 - 112) * p
        if p < 0.85:
            sparkle(d, x, y, 1 if k % 2 else 0)


def scene_build(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    shown, offs = [], {}
    for name, at in ctx["piece_times"]:
        if t >= at:
            shown.append(name)
            p = clamp01((t - at) / 0.22)
            offs[name] = -int(40 * (1 - p) ** 2) + (int(2 * math.sin(p * 9) * (1 - p)) if p < 1 else 0)
    ntape = sum(1 for at in ctx["tape_times"] if t >= at)
    layer = rocket_layer([n for n in ROCKET_PIECES if n in shown], tapes=ntape, offsets=offs)
    paste_rocket(f, layer, *rocket_on_ground(44, 140))
    working = (t * 6) % 1 < 0.5
    draw_pip(f, 76, 140, t, mood="happy", look=-1, arm_l="work" if working else "out")
    if working and ntape:
        sparkle(d, 60, 110 + (int(t * 10) % 3) * 6, 1, (255, 255, 255))


def scene_countdown(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    level = clamp01(st / (ctx["scenes"]["countdown"][1] - ctx["scenes"]["countdown"][0]))
    rng = random.Random(int(t * 30))
    sx = rng.randint(-1, 1) if level > 0.3 else 0
    puffs = []
    for k in range(int(level * 6)):
        puffs.append((44 + (k - 3) * 4, 141, 2 + (k % 2), 0.2))
    layer = rocket_layer(pip_mood="normal", t=t)
    cx, cy = rocket_on_ground(44 + sx, 140)
    smoke(d, puffs)
    paste_rocket(f, layer, cx, cy)


def launch_alt(st):
    return 0.0 if st < 0.6 else 60 * (st - 0.6) ** 2


def scene_launch(f, d, t, st, ctx):
    alt = launch_alt(st)
    scroll = max(0.0, alt - 60)
    draw_sky(d, clamp01(scroll / 400))
    speed = 0 if st < 0.6 else 120 * (st - 0.6)
    draw_stars(d, t, scroll * 0.5, int(min(10, speed * 0.04)))
    r = 12 + min(8, scroll * 0.02)
    draw_moon(d, MOON[0], MOON[1] + min(30, scroll * 0.08), r)
    gy = GROUND + int(scroll)
    draw_ground(d, t, gy=gy, fireflies=False)
    rng = random.Random(int(t * 30))
    # smoke left behind in the world
    puffs = []
    for k in range(40):
        born = 0.3 + k * 0.06
        if st < born:
            break
        age = st - born
        wy = 141 - launch_alt(born)  # world y where the puff was born
        puffs.append((44 + rng.randint(-1, 1) + (k % 5 - 2) * age * 6,
                      wy + scroll + age * 4, 2 + age * 4, clamp01(age / 2.5)))
    smoke(d, puffs)
    sx = rng.randint(-1, 1) if st < 0.8 else 0
    by = 140 - alt + scroll
    layer = rocket_layer(flame=1.0 if st > 0.15 else 0.4, pip_mood="happy", t=t, rng=rng)
    paste_rocket(f, layer, *rocket_on_ground(44 + sx, by))


def scene_fall(f, d, t, st, ctx):
    uh_end = ctx["uh_end"] - ctx["scenes"]["fall"][0]
    falling = max(0.0, st - uh_end)
    draw_sky(d, 1.0 - 0.6 * clamp01(falling / 2.5))
    draw_stars(d, t, -falling * 90, int(min(8, falling * 6)))
    draw_moon(d, MOON[0], MOON[1] + 30 - falling * 25, 20)
    rng = random.Random(int(t * 30))
    sputter = st < 0.7 and rng.random() < 0.5
    angle = 6 * math.sin(st * 5) + (-(falling ** 1.3) * 200 if falling else 0)
    cy = 76 + 3 * math.sin(st * 3)
    if falling:
        for k in range(6):
            age = (falling * 2 + k / 6) % 1
            smoke(d, [(54 + rng.randint(-1, 1), cy + 26 - age * 50, 2 + age * 2, 0.3 + age * 0.6)])
    layer = rocket_layer(flame=0.5 if sputter else 0.0, pip_mood="worried", t=t, rng=rng)
    paste_rocket(f, layer, 54, cy, angle)


CRASH = (84, 124, -62)


def scene_puddle(f, d, t, st, ctx):
    land = 0.55
    scroll = 200 * (1 - ease(st / land)) if st < land else 0
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON)
    draw_ground(d, t, gy=GROUND + int(scroll))
    if scroll == 0:
        draw_puddle(d, t)
    if st < land:
        p = st / land
        layer = rocket_layer(pip_mood="worried", t=t)
        paste_rocket(f, layer, CRASH[0], -30 + (CRASH[1] + 30) * p * p, CRASH[2] * p - 300 * (1 - p))
    else:
        paste_rocket(f, rocket_layer(t=t), CRASH[0], CRASH[1], CRASH[2])
        age = st - land
        if age < 0.8:
            smoke(d, [(CRASH[0] + dx * (2 + age * 14), 140 - age * 6, 2 + age * 3, clamp01(age / 0.8))
                      for dx in (-1, -0.4, 0.4, 1)])
    if st >= 0.9:
        a = st - 0.9
        if a < 0.45:  # pop out with a little hop
            x, y = 78 - a * 8, 140 - math.sin(a / 0.45 * math.pi) * 14 + a / 0.45 * 6
            draw_pip(f, x, y, t, mood="surprised", arm_l="up", arm_r="up")
        else:
            w = clamp01((st - 1.6) / 1.6)
            x = 74 - 14 * w
            walking = 0 < w < 1
            bob = 1 if walking and (t * 6) % 1 < 0.5 else 0
            mood = "surprised" if st > ctx["moon_word"] - ctx["scenes"]["puddle"][0] else "normal"
            draw_pip(f, x, 146 - bob, t, mood=mood, look=-1)
            if mood == "surprised" and (t * 3) % 1 < 0.6:
                d.line([(x - 1, 108), (x - 1, 112)], fill=(255, 230, 90))
                d.point((x - 1, 114), fill=(255, 230, 90))


def scene_touch(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    touch = 0.45
    draw_puddle(d, t, ripple_t=(st - touch) if st > touch else None)
    paste_rocket(f, rocket_layer(t=t), CRASH[0], CRASH[1], CRASH[2])
    reaching = 0.15 < st < 0.95
    hop = int(abs(math.sin((st - 1.0) * 7)) * 4) if 1.0 < st < 2.4 else 0
    draw_pip(f, 60, 146 - hop, t, mood="happy" if st > touch else "surprised", look=-1,
             arm_l="reach" if reaching else "up", arm_r="down" if reaching else "up")
    if st > touch:
        for k in range(6):
            p = ((st - touch) * 0.5 + k / 6) % 1
            sparkle(d, 30 + k * 6 + math.sin(t * 2 + k) * 3, 146 - p * 50, 1 if p < 0.6 else 0)


HEART = [".kk.kk.", "krrkrrk", "krrrrrk", ".krrrk.", "..krk..", "...k..."]


def scene_end(f, d, t, st, ctx):
    draw_sky(d); draw_stars(d, t); draw_moon(d, *MOON); draw_ground(d, t)
    draw_puddle(d, t)
    paste_rocket(f, rocket_layer(t=t), CRASH[0], CRASH[1], CRASH[2])
    wave = (t * 3) % 1 < 0.5
    draw_pip(f, 60, 146, t, mood="happy", arm_r="up" if wave else "out")
    y0 = 104 + int(2 * math.sin(t * 3))
    for yy, row in enumerate(HEART):
        for xx, c in enumerate(row):
            if c != ".":
                d.point((57 + xx, y0 + yy), fill=PAL[c] if c == "k" else (255, 90, 120))
    for k in range(4):
        sparkle(d, 20 + k * 22, 100 + 8 * math.sin(t * 2 + k), 1 if (t * 2 + k) % 2 < 1 else 0)


SCENES = {
    "intro": scene_intro, "dream": scene_dream, "build": scene_build, "countdown": scene_countdown,
    "launch": scene_launch, "fall": scene_fall, "puddle": scene_puddle, "touch": scene_touch,
    "end": scene_end,
}


# ============================================================================
# Full-resolution overlays: hook title, captions, countdown numbers, end card
# ============================================================================
_fonts: dict[int, ImageFont.FreeTypeFont] = {}


def font(size):
    size = int(size)
    if size not in _fonts:
        _fonts[size] = ImageFont.truetype(FONT_PATH, size)
    return _fonts[size]


def text_c(d, cx, cy, s, size, fill=(255, 255, 255), stroke=None):
    fnt = font(size)
    sw = stroke if stroke is not None else max(4, size // 10)
    d.text((cx, cy), s, font=fnt, fill=fill, anchor="mm", stroke_width=sw, stroke_fill=(10, 8, 24))


def caption_groups(words):
    groups, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) == 3 or w[0][-1] in ",.!?":
            groups.append(cur)
            cur = []
    if cur:
        groups.append(cur)
    return groups


def draw_captions(d, t, lines, caps):
    for ln in lines:
        if ln["scene"] == "countdown":
            continue
        if not (ln["start"] - 0.05 <= t <= ln["end"] + 0.25):
            continue
        groups = caps[ln["i"]]
        g = next((g for g in groups if t <= g[-1][2] + 0.02), groups[-1])
        hi = (110, 240, 255) if ln["who"] == "pip" else (255, 216, 77)
        size = 96
        fnt = font(size)
        parts = [w.upper() for w, _, _ in g]
        space = fnt.getlength(" ")
        widths = [fnt.getlength(p) for p in parts]
        total = sum(widths) + space * (len(parts) - 1)
        while total > W - 140 and size > 50:
            size -= 6
            fnt = font(size)
            space = fnt.getlength(" ")
            widths = [fnt.getlength(p) for p in parts]
            total = sum(widths) + space * (len(parts) - 1)
        x = (W - total) / 2
        y = 930
        for (w, a, b), p, wd in zip(g, parts, widths):
            active = a <= t < b + 0.02
            col = hi if active else (255, 255, 255)
            yy = y - (8 if active else 0)
            d.text((x, yy), p, font=fnt, fill=col, anchor="lm",
                   stroke_width=max(5, size // 11), stroke_fill=(10, 8, 24))
            x += wd + space
        return


def draw_overlays(img, t, ctx):
    d = ImageDraw.Draw(img)
    lines = ctx["lines"]
    if t < 3.0:  # hook title
        p = ease(t / 0.35)
        text_c(d, W / 2, 210, "PIP WANTS TO", 86 * (0.6 + 0.4 * p))
        text_c(d, W / 2, 320, "TOUCH THE MOON", 96 * (0.6 + 0.4 * p), fill=(255, 216, 77))
    for k, ln in enumerate(l for l in lines if l["scene"] == "countdown"):
        nxt = ln["end"] + 0.45
        if ln["start"] - 0.05 <= t < nxt:
            p = ease((t - ln["start"] + 0.05) / 0.18)
            col = [(255, 216, 77), (255, 150, 60), (255, 80, 90)][k % 3]
            text_c(d, W / 2, 620, str(3 - k), 360 * (1.4 - 0.4 * p), fill=col, stroke=18)
    last = lines[-1]
    if t >= last["start"] - 0.1:
        p = ease((t - last["start"] + 0.1) / 0.3)
        text_c(d, W / 2, 230, "FOLLOW FOR", 84 * (0.6 + 0.4 * p))
        text_c(d, W / 2, 340, "MORE PIP!", 110 * (0.6 + 0.4 * p), fill=(110, 240, 255))
    draw_captions(d, t, lines, ctx["caps"])


# ============================================================================
# Main
# ============================================================================
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", type=Path, default=HERE / "models",
                    help="folder with kokoro-v1.0.onnx and voices-v1.0.bin")
    ap.add_argument("--out", type=Path, default=HERE / "output" / "pip_moon_short.mp4")
    ap.add_argument("--preview", type=float, default=None, help="render a single frame at this time (s)")
    args = ap.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    work = args.out.parent / "work"

    print("1/4 Voices (Kokoro TTS)")
    lines = synth_voices(args.models, work / "voice_cache")
    scenes, names, total = build_timeline(lines)
    print(f"    total length {total:.1f}s, scenes: " + ", ".join(f"{n}@{scenes[n][0]:.1f}" for n in names))

    b_line = next(ln for ln in lines if ln["scene"] == "build")
    span = b_line["end"] - b_line["start"]
    piece_times = [(n, b_line["start"] - 0.2 + span * 0.55 * k / (len(ROCKET_PIECES) - 1))
                   for k, n in enumerate(ROCKET_PIECES)]
    tape_times = [b_line["start"] + span * (0.68 + 0.04 * k) for k in range(len(TAPES))]
    build_events = [("pop", at) for _, at in piece_times] + [("tape", at) for at in tape_times]
    puddle_line = next(ln for ln in lines if ln["scene"] == "puddle")
    moon_word = next(a for w, a, b in word_times(puddle_line) if w.startswith("moon"))
    ctx = dict(
        lines=lines, scenes=scenes, piece_times=piece_times, tape_times=tape_times,
        uh_end=next(ln for ln in lines if ln["scene"] == "fall")["end"], moon_word=moon_word,
        caps={ln["i"]: caption_groups(word_times(ln)) for ln in lines},
    )

    def render(t):
        name = next(n for n in names if scenes[n][0] <= t < scenes[n][1]) if t < total else names[-1]
        low = Image.new("RGB", (LW, LH))
        d = ImageDraw.Draw(low)
        SCENES[name](low, d, t, t - scenes[name][0], ctx)
        big = low.resize((W, H), Image.NEAREST)
        draw_overlays(big, t, ctx)
        return big

    if args.preview is not None:
        p = args.out.with_name(f"preview_{args.preview:.1f}.png")
        render(args.preview).save(p)
        print("preview ->", p)
        return

    print("2/4 Music + sound effects (NumPy)")
    audio = mix_audio(lines, scenes, total, build_events)
    wav = work / "mix.wav"
    write_wav(wav, audio)

    with open(args.out.with_suffix(".srt"), "w") as fh:
        def ts(x):
            return f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(x * 1000 % 1000):03d}"
        for k, ln in enumerate(lines, 1):
            fh.write(f"{k}\n{ts(ln['start'])} --> {ts(ln['end'])}\n{ln['text']}\n\n")

    print("3/4 + 4/4 Animating frames (Pillow) and encoding (FFmpeg)")
    nframes = int(total * FPS)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", str(wav),
           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
           "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart",
           str(args.out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(nframes):
        proc.stdin.write(render(i / FPS).tobytes())
        if i % 150 == 0:
            print(f"    frame {i}/{nframes}")
    proc.stdin.close()
    proc.wait()
    print("done ->", args.out)


if __name__ == "__main__":
    main()
