#!/usr/bin/env python3
"""Pip Episode 2: "Pip and the Last Christmas Light".

An original rhyming Christmas Short, built to practise every core video-editing technique:
camera angles and movement, keyframing, speed ramping, transitions, colour grading, VFX,
motion graphics, text effects, lower thirds, B-roll, intro and outro effects, sound design,
voice-over and subtitles. edit_sheet.md (written next to the video) lists where each one appears.

Free tools on any computer, no GPU: Kokoro TTS, NumPy, Pillow, FFmpeg.
Reuses Pip's sprite and the audio helpers from ../pip-moon/make_video.py.

Usage:
  python make_episode2.py --models ../pip-moon/models
"""
from __future__ import annotations

import argparse
import math
import random
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "pip-moon"))
import make_video as base  # noqa: E402
from make_video import (EYE, FPS, H, SR, W, add, clamp01, font, lerp, midi, noise,  # noqa: E402
                        pip_sprite, tone, word_times, write_wav)

# ----------------------------------------------------------------------------
# Script: rhyming narration, like a bedtime story. (speaker, text, scene, pause_before)
# ----------------------------------------------------------------------------
SCRIPT = [
    ("narr", "On Christmas Eve, the town's great star went dark.", "town", 1.6),
    ("narr", "No light was left... except one tiny spark.", "town", 0.3),
    ("narr", "The children cried: without our star so bright,", "kids", 0.6),
    ("narr", "how will Santa ever find our town tonight?", "kids", 0.2),
    ("pip", "Don't worry. I have an idea!", "idea", 0.5),
    ("narr", "So up the tree Pip climbed, through the wind and the snow,", "climb", 0.5),
    ("narr", "and he gave the star the only thing he had... his glow.", "climb", 0.3),
    ("narr", "But there was a catch.", "catch", 3.0),
    ("narr", "Without his light, Pip couldn't blink, or think, or even stay awake.", "catch", 0.5),
    ("narr", "He powered down in the snow, for the whole town's sake.", "catch", 0.2),
    ("pip", "Goodnight... town.", "catch", 0.5),
    ("narr", "At midnight, the children looked up at their star, shining wide,", "midnight", 1.8),
    ("narr", "and every one of them wished for the robot outside.", "midnight", 0.2),
    ("narr", "The star heard their wish, and it sent back his light,", "return", 0.6),
    ("narr", "brighter than ever, golden and white.", "return", 0.2),
    ("pip", "Merry Christmas, everyone!", "merry", 1.0),
    ("narr", "Some lights grow bigger when you give them away.", "outro", 0.7),
    ("narr", "Follow for more Pip, and have a merry Christmas day!", "outro", 0.3),
]
TAIL = 3.2
VOICES = {"narr": ("bf_emma", 0.95), "pip": ("am_puck", 0.9)}
PIP_PITCH = 1.2

# Transition INTO each scene: (kind, seconds)
TRANSITIONS = {"kids": ("crossfade", 0.5), "idea": ("whip", 0.3), "climb": ("wipe", 0.5),
               "catch": ("crossfade", 0.3), "midnight": ("dip", 1.0), "return": ("crossfade", 0.5),
               "merry": ("flash", 0.5), "outro": ("crossfade", 0.5)}

WW, WH = 200, 300          # world size in art pixels
VW, VH = 108, 192          # camera view at zoom 1 (art pixels) -> 1080x1920
GROUND = 250
STAR = (100, 96)
PIP_HOME = (124, 264)
KIDS = [(56, 266, 0), (72, 268, 1), (152, 267, 2)]
CLIMB = [(124, 264), (140, 244), (122, 206), (118, 172), (112, 140)]

# Colour grades: (warmth, saturation, brightness, contrast)
COOL = (-0.4, 0.85, 0.95, 1.05)
DESAT = (-0.6, 0.25, 0.72, 1.1)
NEUTRAL = (-0.1, 0.95, 0.98, 1.0)
GOLDEN = (0.5, 1.12, 1.06, 1.05)


# ============================================================================
# Keyframes
# ============================================================================
EASE = {
    "lin": lambda x: x,
    "io": lambda x: x * x * (3 - 2 * x),
    "out": lambda x: 1 - (1 - x) ** 3,
    "in": lambda x: x ** 3,
    "back": lambda x: 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2,
}


class Track:
    """Keyframed value: Track((t0, v0), (t1, v1, 'io'), ...). Values may be numbers or tuples."""

    def __init__(self, *keys):
        self.k = sorted(keys, key=lambda k: k[0])

    def __call__(self, t):
        k = self.k
        if t <= k[0][0]:
            return k[0][1]
        for a, b in zip(k, k[1:]):
            if t <= b[0]:
                p = EASE[b[2] if len(b) > 2 else "io"]((t - a[0]) / max(1e-6, b[0] - a[0]))
                if isinstance(a[1], tuple):
                    return tuple(x + (y - x) * p for x, y in zip(a[1], b[1]))
                return a[1] + (b[1] - a[1]) * p
        return k[-1][1]


# ============================================================================
# Voice-over + timeline
# ============================================================================
def synth_voices(models: Path, cache: Path):
    from kokoro_onnx import Kokoro
    import soundfile as sf

    kokoro = None
    cache.mkdir(parents=True, exist_ok=True)
    lines, t = [], 0.0
    for i, (who, text, scene, pause) in enumerate(SCRIPT):
        voice, speed = VOICES[who]
        wav = cache / f"line_{i:02d}_{abs(hash((who, text, voice, speed))) % 10**8}.wav"
        if wav.exists():
            audio, _ = sf.read(wav, dtype="float32")
        else:
            kokoro = kokoro or Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
            audio, sr = kokoro.create(text, voice=voice, speed=speed, lang="en-us")
            audio = np.asarray(audio, dtype=np.float32)
            if sr != SR:
                audio = np.interp(np.arange(int(len(audio) * SR / sr)) * sr / SR,
                                  np.arange(len(audio)), audio).astype(np.float32)
            audio = base.trim_silence(audio)
            if who == "pip":
                audio = base.pitch_up(audio, PIP_PITCH).astype(np.float32)
            sf.write(wav, audio, SR)
        t += pause
        dur = len(audio) / SR
        lines.append(dict(i=i, who=who, text=text, scene=scene, pre=pause, start=t, end=t + dur, audio=audio))
        print(f"  [{t:6.2f}s] {who:4s} {text}")
        t += dur
    scenes, order = {}, []
    for ln in lines:
        if ln["scene"] not in scenes:
            scenes[ln["scene"]] = [ln["start"] - ln["pre"], None]
            order.append(ln["scene"])
    total = lines[-1]["end"] + TAIL
    for a, b in zip(order, order[1:] + [None]):
        scenes[a][1] = scenes[b][0] if b else total
    return lines, {k: tuple(v) for k, v in scenes.items()}, order, total


# ============================================================================
# World art (200x300 art pixels)
# ============================================================================
_r = random.Random(11)
SKY_STARS = [(_r.randrange(WW), _r.randrange(200), _r.random() * 6.28, _r.random()) for _ in range(120)]
HOUSES = [(-4, 34, 46, (70, 62, 110)), (28, 30, 60, (88, 60, 96)), (56, 34, 40, (60, 74, 112)),
          (132, 32, 52, (84, 66, 104)), (162, 42, 64, (64, 70, 118))]
TIERS = [(104, 140, 16), (120, 172, 28), (146, 206, 40), (176, 244, 52)]  # apex_y, base_y, half width
ORN_COLS = [(255, 70, 80), (255, 210, 70), (90, 170, 255), (255, 120, 200), (120, 255, 170)]


def _ornaments():
    pts, rr = [], random.Random(3)
    for apex, basey, hw in TIERS:
        for _ in range(5):
            y = rr.uniform(apex + 10, basey - 3)
            span = hw * (y - apex) / (basey - apex) - 3
            pts.append((int(100 + rr.uniform(-span, span)), int(y)))
    pts.sort(key=lambda p: p[1])
    return pts


ORNAMENTS = _ornaments()

KID_MAP = [
    ".....ww.....", "....HHHH....", "...HHHHHH...", "..HHHHHHHH..", "..hhhhhhhh..",
    "..ssssssss..", "..ssssssss..", "..sKssssKs..", "..ssssssss..", "..sssMMsss..",
    "...ssssss...", "..CCCCCCCC..", "..CCCCCCCC..", ".BBBBBBBBBB.", ".BBBBBBBBBB.",
    "BBBBBBBBBBBB", "BBBBBBBBBBBB", "sBBBBBBBBBBs", ".BBBBBBBBBB.", ".BBBBBBBBBB.",
    ".BBBBBBBBBB.", "..pppppppp..", "..ppp..ppp..", "..ppp..ppp..", "..ppp..ppp..",
    "..ppp..ppp..", ".kkkk..kkkk.", ".kkkk..kkkk.",
]
KID_COLS = [
    dict(H=(220, 60, 70), h=(250, 240, 240), s=(240, 200, 170), C=(255, 210, 70), B=(60, 110, 200)),
    dict(H=(60, 170, 90), h=(250, 240, 240), s=(200, 150, 110), C=(255, 120, 120), B=(130, 80, 180)),
    dict(H=(80, 130, 230), h=(250, 240, 240), s=(140, 95, 70), C=(120, 230, 200), B=(210, 70, 70)),
]


def kid_sprite(k, happy=False, arms_up=False):
    rows = [list(r) for r in KID_MAP]
    if happy:
        rows[9][4] = rows[9][7] = "M"
        rows[8][4] = rows[8][7] = "s"
    if arms_up:
        for r in (15, 16, 17):
            rows[r][0] = rows[r][11] = "."
        for r in (12, 13, 14):
            rows[r][0] = rows[r][11] = "B"
        rows[11][0] = rows[11][11] = "s"
    pal = dict(KID_COLS[k], w=(250, 250, 255), K=(30, 25, 40), M=(150, 60, 70) if happy else (70, 40, 50),
               p=(50, 50, 80), k=(40, 30, 44))
    img = Image.new("RGBA", (12, 28), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != ".":
                px[x, y] = pal[c] + (255,)
    return img


def pip_img(t, mood="normal", look=0, arm_l="down", arm_r="down", power=1.0, gold=0.0, asleep=False):
    """Pip with extra states: power (0..1 dims the eyes, 0 = lights off) and a golden glow."""
    spr = pip_sprite(0.05 if asleep else t, mood="normal" if asleep else mood, look=look,
                     arm_l=arm_l, arm_r=arm_r, lights=power > 0.5)
    a = np.array(spr)
    eye = np.all(a[..., :3] == EYE, axis=-1)
    a[eye, :3] = np.array(lerp((22, 34, 58), EYE, power if not gold else 1.0))
    if gold > 0:
        warm = np.all(a[..., :3] == (255, 80, 90), axis=-1) | np.all(a[..., :3] == (255, 170, 60), axis=-1)
        a[warm, :3] = np.array(lerp((255, 80, 90), (255, 220, 90), gold))
        a[eye, :3] = np.array(lerp(EYE, (255, 236, 150), gold * 0.8))
    return Image.fromarray(a)


class Canvas:
    """The world image plus an 'emissive' layer used for the glow (bloom) VFX."""

    def __init__(self, t, vt, star=0.0, orn=0.0, win=0.0):
        self.img = SKY.copy()
        self.emit = Image.new("RGB", (WW, WH))
        self.d, self.e = ImageDraw.Draw(self.img), ImageDraw.Draw(self.emit)
        d = self.d
        for x, y, ph, b in SKY_STARS:
            tw = 0.5 + 0.5 * math.sin(vt * 3 + ph)
            c = int(110 + 140 * tw * (0.4 + 0.6 * b))
            d.point((x, y), fill=(c, c, min(255, c + 25)))
        base.draw_moon(d, 172, 40, 8)
        for k, (x, w, h, col) in enumerate(HOUSES):
            top = GROUND - h
            d.rectangle([x, top, x + w, GROUND], fill=col)
            d.polygon([(x - 3, top), (x + w // 2, top - 14), (x + w + 3, top)], fill=(226, 234, 248))
            d.line([(x - 3, top), (x + w + 3, top)], fill=(170, 180, 210))
            d.rectangle([x + w // 2 - 3, top - 16, x + w // 2 + 1, top - 8], fill=(80, 60, 70))
            for j in range((h - 10) // 12):
                for i in range(max(1, (w - 6) // 10)):
                    wx, wy = x + 5 + i * 10, top + 7 + j * 12
                    lit = win > 0 and ((k * 7 + i * 3 + j) % 4 != 0)
                    col_w = lerp((40, 38, 70), (255, 200, 110), win) if lit else (40, 38, 70)
                    d.rectangle([wx, wy, wx + 4, wy + 5], fill=col_w)
                    if lit and win > 0.3:
                        self.e.rectangle([wx, wy, wx + 4, wy + 5], fill=lerp((0, 0, 0), (255, 170, 80), win))
        d.rectangle([0, GROUND, WW, WH], fill=(214, 222, 240))
        for x in range(0, WW, 3):
            d.point((x, GROUND - (x // 3) % 2), fill=(236, 242, 252))
        for y in range(GROUND + 5, WH, 5):
            for x in ((y // 5) % 2 * 4, ) + tuple(range(8 + (y // 5) % 2 * 4, WW, 8)):
                d.point((x, y), fill=(194, 204, 230))
        # the tree
        d.rectangle([95, 236, 105, GROUND + 2], fill=(110, 70, 50))
        for apex, basey, hw in reversed(TIERS):
            d.polygon([(100, apex), (100 - hw, basey), (100 + hw, basey)], fill=(28, 96, 66))
            d.polygon([(100, apex), (100, basey), (100 + hw, basey)], fill=(22, 78, 56))
            for x in range(100 - hw, 100 + hw + 1, 2):
                d.point((x, basey), fill=(230, 236, 250))
                if (x // 2) % 3 == 0:
                    d.point((x, basey - 1), fill=(230, 236, 250))
        for k, (x, y) in enumerate(ORNAMENTS):
            on = clamp01(orn * len(ORNAMENTS) - k)
            col = ORN_COLS[k % len(ORN_COLS)]
            tw = 0.75 + 0.25 * math.sin(vt * 4 + k)
            c = lerp(tuple(v // 3 for v in col), col, on * tw)
            d.rectangle([x, y, x + 1, y + 1], fill=c)
            if on > 0:
                self.e.rectangle([x, y, x + 1, y + 1], fill=lerp((0, 0, 0), col, on * tw))
        self.star(vt, star)

    def star(self, vt, on):
        cx, cy = STAR
        pts = []
        for k in range(10):
            a = -math.pi / 2 + k * math.pi / 5
            r = 8 if k % 2 == 0 else 3.5
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        fill = lerp((92, 88, 112), (255, 222, 90), on)
        if on > 0:
            for k in range(8):
                a = vt * 0.6 + k * math.pi / 4
                ln = 12 + 4 * math.sin(vt * 3 + k)
                self.e.line([(cx, cy), (cx + ln * on * math.cos(a), cy + ln * on * math.sin(a))],
                            fill=lerp((0, 0, 0), (255, 200, 90), on * 0.7))
            self.e.polygon(pts, fill=lerp((0, 0, 0), (255, 230, 120), on))
        self.d.polygon(pts, fill=fill, outline=(60, 54, 76) if on < 0.5 else (255, 250, 210))
        if on > 0.3:
            self.d.point((cx, cy), fill=(255, 255, 240))

    def pip(self, x, y, t, glow=True, **kw):
        spr = pip_img(t, **kw)
        self.img.paste(spr, (int(x) - 11, int(y) - 26), spr)
        if glow and kw.get("power", 1.0) > 0.5:
            col = lerp((255, 80, 90), (255, 220, 90), kw.get("gold", 0.0))
            ax, ay = int(x) + 11 - 11 + (0), int(y) - 26
            self.e.ellipse([ax - 1, ay - 1, ax + 1, ay + 1], fill=col)

    def kid(self, k, t, happy=False, arms_up=False, hop=0):
        x, y, _ = KIDS[k]
        spr = kid_sprite(k, happy, arms_up)
        self.img.paste(spr, (x - 6, y - 28 - hop), spr)

    def glow_dot(self, x, y, r, col, core=(255, 255, 240)):
        self.e.ellipse([x - r - 1, y - r - 1, x + r + 1, y + r + 1], fill=col)
        self.d.ellipse([x - r, y - r, x + r, y + r], fill=core)


def make_sky():
    img = Image.new("RGB", (WW, WH))
    d = ImageDraw.Draw(img)
    for y in range(0, WH, 6):
        d.rectangle([0, y, WW, y + 5], fill=lerp((10, 10, 40), (70, 56, 120), y / WH))
    return img


SKY = make_sky()


# ============================================================================
# Scenes: each returns the world, the camera (x, y, zoom, rotation), grade and extras
# ============================================================================
def L(ctx, i, key="start"):
    return ctx["lines"][i][key]


def scene_town(t, st, vt, ctx):
    cv = Canvas(t, vt)
    cv.pip(*PIP_HOME, t)
    cam = Track((L(ctx, 0) - 0.4, (62, 204, 1.0)), (L(ctx, 0, "end"), (138, 204, 1.0)),
                (L(ctx, 1) + 0.3, (138, 204, 1.0)), (L(ctx, 1, "end") + 0.2, (124, 236, 2.6)))(t)
    return dict(cv=cv, cam=cam + (0.0,), grade=COOL, bloom=1.0, wind=40)


def scene_kids(t, st, vt, ctx):
    cv = Canvas(t, vt)
    cv.pip(*PIP_HOME, t)
    for k in range(3):
        cv.kid(k, t)
    s = ctx["scenes"]["kids"][0]
    cam = Track((s, (70, 238, 1.7)), (L(ctx, 3, "end"), (100, 150, 1.25)))(t)
    return dict(cv=cv, cam=cam + (0.0,), grade=COOL, bloom=1.0, wind=40)


def scene_idea(t, st, vt, ctx):
    cv = Canvas(t, vt)
    idea_t = ctx["idea_word"]
    lit = t >= idea_t
    cv.pip(*PIP_HOME, t * (3 if lit else 1), mood="happy" if lit else "normal", arm_r="up" if lit else "down")
    for k in range(3):
        cv.kid(k, t)
    s, e = ctx["scenes"]["idea"]
    cam = Track((s, (124, 236, 3.0)), (e, (124, 234, 3.35), "lin"))(t)

    def overlay(img, d, cam_now):
        if not lit:
            return
        p = clamp01((t - idea_t) / 0.35)
        sx, sy = w2s(cam_now, 124, 222)
        r = int(70 * EASE["back"](p))
        for k in range(10):  # rays
            a = t * 1.5 + k * math.pi / 5
            d.line([(sx + (r + 20) * math.cos(a), sy + (r + 20) * math.sin(a)),
                    (sx + (r + 55) * math.cos(a), sy + (r + 55) * math.sin(a))], fill=(255, 230, 120), width=8)
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 226, 90), outline=(40, 30, 20), width=6)
        d.rectangle([sx - r * 0.45, sy + r * 0.8, sx + r * 0.45, sy + r * 1.35], fill=(170, 170, 190),
                    outline=(40, 30, 20), width=5)
        d.arc([sx - r * 0.5, sy - r * 0.5, sx + r * 0.1, sy + r * 0.1], 180, 270, fill=(255, 255, 240), width=8)
        kinetic_pop(img, "IDEA!", W // 2, 260, t - idea_t, 150, (255, 216, 77))

    return dict(cv=cv, cam=cam + (0.0,), grade=COOL, bloom=1.2, wind=40, overlay=overlay, sub_y=1560)


def climb_pos(t, ctx):
    s = ctx["scenes"]["climb"][0] + 0.3
    e = L(ctx, 6, "end") - 0.3
    n = len(CLIMB) - 1
    p = clamp01((t - s) / (e - s)) * n
    i = min(n - 1, int(p))
    f = p - i
    (x0, y0), (x1, y1) = CLIMB[i], CLIMB[i + 1]
    g = EASE["io"](f)
    return x0 + (x1 - x0) * g, y0 + (y1 - y0) * g - math.sin(f * math.pi) * 10, f


def scene_climb(t, st, vt, ctx):
    cv = Canvas(t, vt)
    for k in range(3):
        cv.kid(k, t)
    x, y, f = climb_pos(t, ctx)
    up = (t * 4) % 1 < 0.5
    cv.pip(x, y, t, look=-1, arm_l="up" if up else "out", arm_r="out" if up else "up")
    lag_x, lag_y, _ = climb_pos(t - 0.35, ctx)
    cam = (lag_x - 6, lag_y - 24, 1.9)
    return dict(cv=cv, cam=cam + (0.0,), grade=COOL, bloom=1.0, wind=170)


def scene_catch(t, st, vt, ctx):
    l7 = L(ctx, 7)
    if t < l7:  # the gift, in slow motion
        gv = vt - ctx["vt_gift0"]
        cv = Canvas(t, vt, star=clamp01((gv - 0.56) / 0.05), orn=clamp01((gv - 0.62) / 0.9))
        for k in range(3):
            cv.kid(k, t, happy=gv > 0.7)
        gone = gv > 0.08
        cv.pip(*CLIMB[-1], vt, look=-1, arm_l="up", power=0.0 if gone else 1.0, mood="normal")
        if 0.08 < gv < 0.56:  # the light orb travels to the star
            p = (gv - 0.08) / 0.48
            ax, ay = CLIMB[-1][0], CLIMB[-1][1] - 27
            ox = ax + (STAR[0] - ax) * p
            oy = ay + (STAR[1] - ay) * p - math.sin(p * math.pi) * 18
            for k in range(10):  # particle trail
                q = max(0, p - k * 0.03)
                tx = ax + (STAR[0] - ax) * q + math.sin(k * 2.1 + gv * 30) * 1.5
                ty = ay + (STAR[1] - ay) * q - math.sin(q * math.pi) * 18
                cv.e.point((tx, ty), fill=lerp((255, 120, 100), (40, 10, 10), k / 10))
            cv.glow_dot(ox, oy, 1.5, (255, 140, 110))
        cam = Track((0.0, (110, 128, 2.6)), (0.55, (104, 116, 3.0)), (0.8, (102, 140, 1.6), "out"),
                    (1.4, (102, 150, 1.4)))(gv)
        bright = Track((0.555, 0.95), (0.58, 1.7, "lin"), (0.9, 0.95))(gv)
        g = COOL[:2] + (bright,) + COOL[3:]
        return dict(cv=cv, cam=cam + (0.0,), grade=g, bloom=1.6, wind=40)
    # the catch: Pip powers down, everything turns grey
    cv = Canvas(t, vt, star=1.0, orn=1.0)
    l8, l10, l10e = L(ctx, 8), L(ctx, 10), L(ctx, 10, "end")
    power = Track((l8, 0.9), (l10, 0.25, "lin"), (l10e, 0.0))(t)
    cv.pip(*PIP_HOME, t, power=power, asleep=t > l10 + 0.4, glow=False)
    cam = Track((l7, (112, 236, 1.9)), (l10e + 0.5, (120, 246, 2.5), "lin"))(t)
    rot = Track((l7, -7.0), (l10e + 0.5, -4.0, "lin"))(t)

    def overlay(img, d, cam_now):
        if t < l8 + 0.2:
            slam_text(img, "BUT THERE WAS A CATCH...", t - l7)
        if t >= l8 - 0.2:
            level = Track((l8, 1.0), (l10, 0.18, "lin"), (l10e, 0.0))(t)
            battery(d, level, t - (l8 - 0.2), gold=False)

    return dict(cv=cv, cam=cam + (rot,), grade=DESAT, bloom=0.8, wind=60, overlay=overlay)


def scene_midnight(t, st, vt, ctx):
    s = ctx["scenes"]["midnight"][0]
    cv = Canvas(t, vt, star=1.0, orn=1.0, win=clamp01((t - s - 0.4) / 1.0))
    l12 = L(ctx, 12)
    for k in range(3):
        cv.kid(k, t, happy=t > l12)
        if t > l12:  # wishes float up to the star
            kx, ky, _ = KIDS[k]
            for j in range(6):
                p = ((t - l12) * 0.45 + j / 6 + k * 0.13) % 1
                x = kx + (STAR[0] - kx) * p + math.sin(p * 12 + j) * 3
                y = ky - 30 + (STAR[1] - ky + 30) * p
                cv.e.point((x, y), fill=(255, 240, 160))
                cv.d.point((x, y), fill=(255, 250, 220))
    cv.pip(*PIP_HOME, t, power=0.0, asleep=True, glow=False)
    cam = Track((s, (70, 238, 1.7)), (L(ctx, 12, "end"), (100, 150, 1.25)))(t)
    grade = Track((s, DESAT), (L(ctx, 11, "end"), NEUTRAL))(t)
    return dict(cv=cv, cam=cam + (0.0,), grade=grade, bloom=1.2, wind=30, lower=("12:00 AM", "Christmas Day"))


def scene_return(t, st, vt, ctx):
    s = ctx["scenes"]["return"][0]
    cv = Canvas(t, vt, star=1.0, orn=1.0, win=1.0)
    for k in range(3):
        cv.kid(k, t, happy=True)
    l13, l14, l14e = L(ctx, 13), L(ctx, 14), L(ctx, 14, "end")
    beam = Track((s, 0.0), (l13 + 1.0, 1.0))(t)
    px_, py_ = PIP_HOME
    if beam > 0:
        a = (STAR[0], STAR[1] + 4)
        b = (px_, py_ - 14)
        lay = Image.new("RGB", (WW, WH))
        ld = ImageDraw.Draw(lay)
        wdt = 2 + 3 * beam
        ld.polygon([(a[0] - 2, a[1]), (a[0] + 2, a[1]), (b[0] + wdt, b[1]), (b[0] - wdt, b[1])],
                   fill=lerp((0, 0, 0), (255, 214, 110), beam))
        cv.img = ImageChops.screen(cv.img, lay)
        cv.d = ImageDraw.Draw(cv.img)
        cv.emit = ImageChops.screen(cv.emit, lay)
        cv.e = ImageDraw.Draw(cv.emit)
        for j in range(14):
            p = ((t - s) * 0.8 + j / 14) % 1
            x = a[0] + (b[0] - a[0]) * p + math.sin(j * 3 + t * 5) * 2
            y = a[1] + (b[1] - a[1]) * p
            cv.e.point((x, y), fill=(255, 255, 220))
    wake = clamp01((t - l14 - 0.4) / 0.8)
    cv.pip(px_, py_, t, power=wake, gold=wake, asleep=wake < 0.5, mood="happy")
    cam = Track((s, (100, 150, 1.25)), (l14, (112, 200, 1.3)), (l14e, (122, 240, 2.0)))(t)
    grade = Track((s, NEUTRAL), (l14e, GOLDEN))(t)

    def overlay(img, d, cam_now):
        if t >= l14 - 0.2:
            battery(d, Track((l14, 0.0), (l14e, 1.0, "out"))(t), t - (l14 - 0.2), gold=True)

    return dict(cv=cv, cam=cam + (0.0,), grade=grade, bloom=1.6, wind=30, overlay=overlay)


def scene_merry(t, st, vt, ctx):
    s, e = ctx["scenes"]["merry"]
    cv = Canvas(t, vt, star=1.0, orn=1.0, win=1.0)
    for k in range(3):
        cv.kid(k, t, happy=True, arms_up=True, hop=int(abs(math.sin(t * 7 + k)) * 4))
    hop = int(abs(math.sin(t * 6)) * 6)
    wave = (t * 3) % 1 < 0.5
    cv.pip(PIP_HOME[0], PIP_HOME[1] - hop, t, mood="happy", gold=1.0, arm_l="up", arm_r="up" if wave else "out")
    rr = random.Random(int(t * 12))
    for _ in range(18):  # confetti sparkles
        x, y = rr.randrange(60, 190), rr.randrange(150, 262)
        cv.e.point((x, y), fill=ORN_COLS[rr.randrange(5)])
    cam = Track((s, (122, 244, 2.2)), (s + 1.8, (100, 206, 1.0), "out"))(t)
    l15 = L(ctx, 15)

    def overlay(img, d, cam_now):
        if t >= l15 - 0.1:
            wave_text(img, "MERRY CHRISTMAS!", t - l15 + 0.1)

    return dict(cv=cv, cam=cam + (0.0,), grade=GOLDEN, bloom=1.4, wind=30, overlay=overlay)


def scene_outro(t, st, vt, ctx):
    s, e = ctx["scenes"]["outro"]
    cv = Canvas(t, vt, star=1.0, orn=1.0, win=1.0)
    for k in range(3):
        cv.kid(k, t, happy=True)
    wave = (t * 3) % 1 < 0.5
    cv.pip(*PIP_HOME, t, mood="happy", gold=1.0, arm_r="up" if wave else "out")
    cam = Track((s, (100, 206, 1.0)), (L(ctx, 17, "end"), (116, 232, 1.5), "lin"))(t)
    return dict(cv=cv, cam=cam + (0.0,), grade=GOLDEN, bloom=1.3, wind=25)


SCENES = {"town": scene_town, "kids": scene_kids, "idea": scene_idea, "climb": scene_climb,
          "catch": scene_catch, "midnight": scene_midnight, "return": scene_return,
          "merry": scene_merry, "outro": scene_outro}


# ============================================================================
# Camera, colour grade, glow, snow, vignette
# ============================================================================
def view_box(cam):
    cx, cy, z = cam[:3]
    hw, hh = VW / z / 2, VH / z / 2
    cx = min(max(cx, hw), WW - hw)
    cy = min(max(cy, hh), WH - hh)
    return cx - hw, cy - hh, cx + hw, cy + hh


def w2s(cam, wx, wy):
    x0, y0, x1, y1 = view_box(cam)
    return (wx - x0) / (x1 - x0) * W, (wy - y0) / (y1 - y0) * H


def grade(img, g):
    warm, sat, bright, contrast = g
    a = np.asarray(img).astype(np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    a = lum[..., None] + (a - lum[..., None]) * sat
    a = (a - 128) * contrast + 128
    a *= bright * np.array([1 + 0.14 * warm, 1 + 0.03 * warm, 1 - 0.16 * warm], dtype=np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def make_vignette():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H / 2) / (H * 0.7)) ** 2)
    v = np.clip(1.0 - 0.55 * np.clip(r - 0.35, 0, None) ** 1.5, 0.45, 1.0)
    return Image.fromarray((np.dstack([v] * 3) * 255).astype(np.uint8))


VIGNETTE = make_vignette()
_s = random.Random(5)
FLAKES = [(_s.uniform(0, W), _s.uniform(0, H), _s.uniform(90, 260), _s.choice((6, 8, 10, 10, 12)),
           _s.uniform(0, 6.28)) for _ in range(150)]


def draw_snow(d, vt, wind):
    for x0, y0, sp, size, ph in FLAKES:
        y = (y0 + vt * sp) % (H + 40) - 20
        x = (x0 + vt * wind * (sp / 180) + 30 * math.sin(vt * 0.8 + ph)) % W
        c = 255 if size >= 10 else 215
        d.rectangle([x, y, x + size, y + size], fill=(c, c, 255))


def render_scene(name, t, ctx):
    vt = ctx["vtime"](t)
    st = t - ctx["scenes"][name][0]
    r = SCENES[name](t, st, vt, ctx)
    cv = r["cv"]
    cam = r["cam"]
    box = view_box(cam)
    world = grade(cv.img, r["grade"])
    frame = world.resize((W, H), Image.NEAREST, box=box)
    glow = cv.emit.filter(ImageFilter.GaussianBlur(2.2)).resize((W, H), Image.BILINEAR, box=box)
    if r["bloom"] != 1.0:
        glow = Image.eval(glow, lambda v, k=r["bloom"]: min(255, int(v * k)))
    frame = ImageChops.screen(frame, glow)
    sharp = cv.emit.resize((W, H), Image.NEAREST, box=box)  # crisp light cores
    frame = ImageChops.lighter(frame, sharp)
    draw_snow(ImageDraw.Draw(frame), vt, r["wind"])
    if cam[3]:
        frame = frame.rotate(cam[3], resample=Image.BICUBIC, fillcolor=(10, 10, 30))
        m = 0.07
        frame = frame.resize((W, H), Image.BICUBIC, box=(W * m, H * m, W * (1 - m), H * (1 - m)))
    frame = ImageChops.multiply(frame, VIGNETTE)
    d = ImageDraw.Draw(frame)
    if "overlay" in r:
        r["overlay"](frame, d, cam)
    return frame, r


# ============================================================================
# Text effects, motion graphics, lower thirds
# ============================================================================
INK = (12, 10, 26)


def text_layer(s, size, fill, stroke=None):
    f = font(size)
    sw = stroke if stroke is not None else max(4, size // 10)
    w = int(f.getlength(s)) + sw * 2 + 8
    h = int(size * 1.35) + sw * 2
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((w / 2, h / 2), s, font=f, fill=fill, anchor="mm", stroke_width=sw, stroke_fill=INK)
    return img


def paste_c(img, layer, cx, cy):
    img.paste(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)), layer)


def kinetic_pop(img, s, cx, cy, age, size, fill):
    if age < 0:
        return
    p = clamp01(age / 0.35)
    sc = 0.2 + 0.8 * EASE["back"](p)
    lay = text_layer(s, int(size * sc), fill)
    lay = lay.rotate(math.sin(age * 9) * 6 * (1 - clamp01(age / 1.2)), resample=Image.BICUBIC, expand=True)
    paste_c(img, lay, cx, cy)


def slam_text(img, s, age):
    """Letters slam in one by one with a camera-shake."""
    if age < 0:
        return
    rows = ["BUT THERE WAS", "A CATCH..."]
    rr = random.Random(int(age * 40))
    shake = 14 * math.exp(-age * 4)
    k = 0
    for row_i, row in enumerate(rows):
        f = font(104)
        x = (W - f.getlength(row)) / 2
        y = 520 + row_i * 140
        for ch in row:
            appear = k * 0.045
            if age >= appear and ch != " ":
                p = clamp01((age - appear) / 0.12)
                size = int(104 * (1.5 - 0.5 * p))
                lay = text_layer(ch, size, (255, 90, 90) if row_i else (255, 255, 255))
                paste_c(img, lay, x + f.getlength(ch) / 2 + rr.uniform(-shake, shake),
                        y + rr.uniform(-shake, shake))
            x += f.getlength(ch)
            k += 1


def wave_text(img, s, age):
    f = font(110)
    rows = ["MERRY", "CHRISTMAS!"]
    for ri, row in enumerate(rows):
        x = (W - f.getlength(row)) / 2
        for k, ch in enumerate(row):
            appear = (k + ri * 5) * 0.04
            if age >= appear:
                p = EASE["back"](clamp01((age - appear) / 0.3))
                col = (255, 80, 90) if (k + ri) % 2 == 0 else (110, 230, 130)
                lay = text_layer(ch, int(110 * p) + 1, col)
                paste_c(img, lay, x + f.getlength(ch) / 2, 360 + ri * 140 + math.sin(age * 6 + k * 0.6) * 14)
            x += f.getlength(ch)


def battery(d, level, age, gold):
    """Motion graphic: Pip's power meter."""
    p = EASE["out"](clamp01(age / 0.35))
    cx, cy = W / 2, 330 - (1 - p) * 300
    w, h = 420, 130
    x0, y0 = cx - w / 2, cy - h / 2
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], 14, fill=INK, outline=(240, 240, 255), width=8)
    d.rectangle([x0 + w, cy - 26, x0 + w + 22, cy + 26], fill=(240, 240, 255))
    col = (255, 210, 70) if gold else (90, 220, 120) if level > 0.6 else (255, 200, 60) if level > 0.25 else (255, 70, 80)
    segs = 5
    for i in range(segs):
        if level > i / segs + 0.02 or (level > i / segs and int(age * 4) % 2 == 0):
            sx = x0 + 18 + i * (w - 36) / segs
            d.rectangle([sx, y0 + 18, sx + (w - 36) / segs - 12, y0 + h - 18], fill=col)
    label = f"PIP POWER {int(round(level * 100))}%"
    d.text((cx, y0 + h + 50), label, font=font(56), fill=col, anchor="mm", stroke_width=6, stroke_fill=INK)


def lower_third(d, title, sub, age, dur, icon=None):
    """Slides in from the left, holds, slides out."""
    if age < 0 or age > dur:
        return
    p_in = EASE["out"](clamp01(age / 0.4))
    p_out = EASE["in"](clamp01((age - (dur - 0.35)) / 0.35))
    x = 60 - (1 - p_in) * 900 - p_out * 900
    y = 1380
    tw = max(font(64).getlength(title), font(44).getlength(sub)) + (150 if icon else 60)
    d.rectangle([x, y, x + tw, y + 170], fill=(12, 10, 26))
    d.rectangle([x, y, x + 14, y + 170 * p_in], fill=(255, 216, 77))
    tx = x + (130 if icon else 40)
    d.text((tx, y + 55), title, font=font(64), fill=(255, 255, 255), anchor="lm")
    d.text((tx, y + 120), sub, font=font(44), fill=(255, 216, 77), anchor="lm")
    if icon == "clock":
        cx, cy, r = x + 75, y + 85, 42
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255), width=7)
        a = -math.pi / 2 + (1 - clamp01(age / 0.8)) * math.pi * 0.6
        d.line([(cx, cy), (cx + 30 * math.cos(a), cy + 30 * math.sin(a))], fill=(255, 216, 77), width=7)
        d.line([(cx, cy), (cx, cy - 22)], fill=(255, 255, 255), width=7)


def draw_subtitles(d, t, ctx, y):
    for ln in ctx["lines"]:
        if ln["i"] in ctx["no_subs"] or not (ln["start"] - 0.05 <= t <= ln["end"] + 0.2):
            continue
        g = next((g for g in ctx["caps"][ln["i"]] if t <= g[-1][2] + 0.02), ctx["caps"][ln["i"]][-1])
        hi = (110, 240, 255) if ln["who"] == "pip" else (255, 216, 77)
        size = 88
        parts = [w.upper() for w, _, _ in g]
        while True:
            f = font(size)
            sp = f.getlength(" ")
            widths = [f.getlength(p) for p in parts]
            total = sum(widths) + sp * (len(parts) - 1)
            if total < W - 140 or size < 50:
                break
            size -= 6
        x = (W - total) / 2
        for (w, a, b), p, wd in zip(g, parts, widths):
            on = a <= t < b + 0.02
            d.text((x, y - (8 if on else 0)), p, font=f, fill=hi if on else (255, 255, 255), anchor="lm",
                   stroke_width=max(5, size // 11), stroke_fill=INK)
            x += wd + sp
        return


# ============================================================================
# Transitions, intro, outro
# ============================================================================
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
DIAG = Image.fromarray(((_xx / W * 0.45 + _yy / H * 0.55) * 255).astype(np.uint8))
DIST = np.sqrt((_xx - W / 2) ** 2 + (_yy - H / 2) ** 2)
del _yy, _xx


def circle_mask(cx, cy, r):
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    return m


def transition(kind, a, b, p):
    if kind == "crossfade":
        return Image.blend(a, b, p)
    if kind == "dip":
        black = Image.new("RGB", (W, H), (4, 4, 12))
        return Image.blend(a, black, p * 2) if p < 0.5 else Image.blend(black, b, (p - 0.5) * 2)
    if kind == "flash":
        white = Image.new("RGB", (W, H), (255, 248, 225))
        return Image.blend(a, white, p / 0.3) if p < 0.3 else Image.blend(white, b, (p - 0.3) / 0.7)
    if kind == "whip":  # horizontal motion-blur pan
        src, off = (a, -p * W) if p < 0.5 else (b, (1 - p) * W)
        k = 1 + int(30 * math.sin(p * math.pi))
        blur = src.resize((max(1, W // k), H), Image.BILINEAR).resize((W, H), Image.BILINEAR)
        return ImageChops.offset(blur, int(off), 0)
    if kind == "wipe":  # diagonal wipe with a snowy edge
        thr = int(p * 290) - 20
        mask = DIAG.point(lambda v: 255 if v < thr else 0)
        out = Image.composite(b, a, mask)
        edge = DIAG.point(lambda v: 255 if thr <= v < thr + 8 else 0)
        return Image.composite(Image.new("RGB", (W, H), (240, 245, 255)), out, edge)
    return b


def draw_intro(img, t, ctx):
    """Intro effect: pixel logo drop + type-on, then an iris opens onto the town."""
    end = ctx["lines"][0]["start"]
    if t >= end:
        return img
    card = Image.new("RGB", (W, H), (12, 10, 34))
    d = ImageDraw.Draw(card)
    rr = random.Random(2)
    for _ in range(120):
        x, y = rr.randrange(W), rr.randrange(H)
        c = 120 + int(100 * (0.5 + 0.5 * math.sin(t * 4 + x)))
        d.rectangle([x, y, x + 5, y + 5], fill=(c, c, 255))
    f = font(300)
    xs = W / 2 - f.getlength("PIP") / 2
    for k, ch in enumerate("PIP"):
        p = EASE["back"](clamp01((t - 0.05 - k * 0.12) / 0.35))
        y = 760 - (1 - p) * 900
        d.text((xs + f.getlength("PIP"[:k]), y), ch, font=f, fill=(255, 216, 77) if k != 1 else (110, 240, 255),
               anchor="lm", stroke_width=20, stroke_fill=INK)
    sub = "EPISODE 2"
    n = int(clamp01((t - 0.5) / 0.35) * len(sub))
    d.text((W / 2, 980), sub[:n] + ("_" if n < len(sub) and int(t * 8) % 2 else ""), font=font(80),
           fill=(255, 255, 255), anchor="mm", stroke_width=8, stroke_fill=INK)
    if t > 0.75:
        d.text((W / 2, 1090), "The Last Christmas Light", font=font(62), fill=(255, 180, 190), anchor="mm",
               stroke_width=6, stroke_fill=INK)
    iris0 = end - 0.45
    if t < iris0:
        return card
    r = EASE["in"](clamp01((t - iris0) / 0.45)) * 1150
    return Image.composite(img, card, circle_mask(W / 2, H * 0.55, r))


def draw_end(img, t, ctx):
    """Outro effect: iris closes on Pip, then the end card with a subscribe animation."""
    t0 = ctx["lines"][-1]["end"] + 0.15
    if t < t0:
        return img
    cam = render_cache["outro_cam"]
    sx, sy = w2s(cam, PIP_HOME[0], PIP_HOME[1] - 14)
    r = 1400 * (1 - EASE["in"](clamp01((t - t0) / 0.6)))
    card = Image.new("RGB", (W, H), (12, 10, 34))
    if r > 0:
        img = Image.composite(img, card, circle_mask(sx, sy, r))
        return img
    age = t - t0 - 0.6
    d = ImageDraw.Draw(card)
    rr = random.Random(4)
    for _ in range(100):
        x, y = rr.randrange(W), rr.randrange(H)
        d.rectangle([x, y, x + 5, y + 5], fill=(180, 180, 230))
    spr = pip_img(t, mood="happy", gold=1.0, arm_r="up" if (t * 3) % 1 < 0.5 else "out")
    big = spr.resize((spr.width * 16, spr.height * 16), Image.NEAREST)
    card.paste(big, (int(W / 2 - big.width / 2), 300 + int(abs(math.sin(t * 5)) * -20)), big)
    p = EASE["back"](clamp01(age / 0.4))
    d.text((W / 2, 860), "FOLLOW FOR", font=font(int(84 * p) + 1), fill=(255, 255, 255), anchor="mm",
           stroke_width=8, stroke_fill=INK)
    d.text((W / 2, 980), "MORE PIP!", font=font(int(120 * p) + 1), fill=(110, 240, 255), anchor="mm",
           stroke_width=10, stroke_fill=INK)
    pressed = age > 1.1
    bx, by = W / 2, 1200
    d.rounded_rectangle([bx - 270, by - 75, bx + 270, by + 75], 22,
                        fill=(90, 90, 110) if pressed else (255, 60, 70))
    d.text((bx, by), "SUBSCRIBED" if pressed else "SUBSCRIBE", font=font(66), fill=(255, 255, 255), anchor="mm")
    hx = bx + 240 - clamp01((age - 0.5) / 0.5) * 140
    hy = by + 160 - clamp01((age - 0.5) / 0.5) * 120 + (12 if 1.0 < age < 1.2 else 0)
    if age > 0.4:  # pointer hand
        d.polygon([(hx, hy), (hx + 30, hy + 90), (hx + 48, hy + 60), (hx + 85, hy + 95), (hx + 100, hy + 80),
                   (hx + 62, hy + 46), (hx + 95, hy + 30)], fill=(255, 255, 255), outline=INK)
    d.text((W / 2, 1420), "EP 3 \u00b7 COMING SOON", font=font(58), fill=(255, 216, 77), anchor="mm",
           stroke_width=6, stroke_fill=INK)
    return card


render_cache: dict = {}


# ============================================================================
# Audio: music box waltz, sound design, voice-over
# ============================================================================
def bell(freq, dur=1.2, vol=0.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    w = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.01 * t) * np.exp(-t * 6)
    return (w * np.exp(-t * 3.2) * np.minimum(1, t / 0.004) * vol).astype(np.float32)


def music_box(total):
    beat = 60 / 88
    melody = [(76, 79, 84), (74, 79, 83), (72, 76, 81), (77, 81, 84), (79, 76, 72), (81, 77, 72),
              (71, 74, 79), (72, 76, 79)]
    bass = [48, 43, 45, 41, 48, 41, 43, 48]
    buf = np.zeros(int(total * SR) + SR * 2, dtype=np.float32)
    t, k = 0.0, 0
    while t < total:
        bar = (k // 3) % 8
        note = melody[bar][k % 3]
        add(buf, bell(midi(note), 1.4, 0.16), t)
        if k % 3 == 0:
            add(buf, tone(midi(bass[bar]), midi(bass[bar]), beat * 3, "sine", decay=1.2, vol=0.22), t)
        t += beat
        k += 1
    return buf[: int(total * SR)]


def whoosh(dur, vol=0.4, seed=1, smooth=12):
    x = noise(dur, smooth, 1.0, seed)
    n = len(x)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return (x * env * vol).astype(np.float32)


def mix_audio(ctx, total):
    lines, sc = ctx["lines"], ctx["scenes"]
    n = int(total * SR)
    voice = np.zeros(n, dtype=np.float32)
    for ln in lines:
        add(voice, ln["audio"] * 0.95, ln["start"])
    sfx = np.zeros(n, dtype=np.float32)
    # ambience: winter wind under everything
    wind = noise(total, 300, 2.2, seed=9)
    tt = np.arange(len(wind)) / SR
    sfx += (wind * (0.6 + 0.4 * np.sin(tt * 0.7)) * 0.05).astype(np.float32)[:n]
    # intro logo
    add(sfx, whoosh(0.5, 0.35, 2), 0.0)
    for k in range(3):
        add(sfx, tone(500 + k * 150, 900 + k * 200, 0.1, "square", decay=18, vol=0.12), 0.25 + k * 0.12)
    add(sfx, bell(midi(84), 1.5, 0.25), 0.9)
    # transitions
    for name, (kind, dur) in TRANSITIONS.items():
        t0 = sc[name][0]
        if kind == "whip":
            add(sfx, whoosh(0.35, 0.7, 3, 4), t0 - 0.05)
        elif kind in ("wipe", "crossfade"):
            add(sfx, whoosh(dur + 0.2, 0.25, 4), t0 - 0.1)
    # idea "ding"
    add(sfx, bell(midi(88), 1.0, 0.3), ctx["idea_word"])
    add(sfx, bell(midi(95), 0.8, 0.18), ctx["idea_word"] + 0.08)
    # climbing taps
    s, e = sc["climb"][0] + 0.3, L(ctx, 6, "end") - 0.3
    for k in range(len(CLIMB) - 1):
        add(sfx, tone(300, 520, 0.12, "triangle", decay=14, vol=0.25), s + (e - s) * (k + 0.5) / (len(CLIMB) - 1))
    # speed ramp: slowed-down whoosh, then the star ignites
    g0 = ctx["gift0"]
    ign = ctx["ignite_t"]
    tt = np.arange(int(2.0 * SR)) / SR
    slow = np.sin(2 * np.pi * np.cumsum(np.linspace(520, 140, len(tt))) / SR) * np.sin(np.linspace(0, np.pi, len(tt)))
    add(sfx, (slow * 0.12).astype(np.float32), g0 + 0.2)
    add(sfx, whoosh(2.0, 0.25, 6, 60), g0 + 0.2)
    add(sfx, tone(90, 40, 1.4, "sine", decay=3, vol=0.5), ign)
    for k, m in enumerate((84, 88, 91, 96, 100)):
        add(sfx, bell(midi(m), 1.4, 0.14), ign + k * 0.06)
    # the catch: riser then a cinematic hit
    l7 = L(ctx, 7)
    rise = noise(0.9, 20, 0.5, seed=12) * np.linspace(0, 1, int(0.9 * SR)) ** 2
    add(sfx, rise.astype(np.float32), l7 - 0.9)
    add(sfx, tone(70, 32, 1.8, "sine", decay=2.2, vol=1.0), l7)
    add(sfx, noise(0.6, 25, 0.8, seed=13) * np.exp(-np.arange(int(0.6 * SR)) / SR * 8), l7)
    # power down
    add(sfx, tone(700, 60, 1.6, "square", decay=1.5, vol=0.12), L(ctx, 10) + 0.3)
    # midnight clock chimes
    m0 = sc["midnight"][0]
    for k in range(3):
        add(sfx, bell(midi(60), 2.2, 0.35), m0 + 0.3 + k * 0.5)
        add(sfx, bell(midi(67), 2.2, 0.15), m0 + 0.3 + k * 0.5)
    # wish sparkles
    rr = random.Random(7)
    for k in range(10):
        add(sfx, bell(midi(rr.choice((88, 91, 93, 96))), 0.7, 0.08), L(ctx, 12) + k * 0.28)
    # beam hum + power up
    r0 = sc["return"][0]
    hum = tone(110, 220, sc["return"][1] - r0, "sine", decay=0.2, vol=0.12)
    add(sfx, hum * np.minimum(1, np.arange(len(hum)) / (0.6 * SR)), r0)
    add(sfx, tone(80, 900, 1.0, "square", decay=1.0, vol=0.1), L(ctx, 14) + 0.4)
    # merry: flash whoosh, boings
    m0 = sc["merry"][0]
    add(sfx, whoosh(0.6, 0.4, 14), m0 - 0.2)
    for k in range(4):
        add(sfx, tone(260, 600, 0.15, "triangle", decay=10, vol=0.2), m0 + 0.4 + k * 0.52)
    # outro: iris, end card, subscribe click
    t_end = lines[-1]["end"] + 0.15
    add(sfx, whoosh(0.6, 0.3, 15), t_end)
    add(sfx, bell(midi(84), 1.2, 0.2), t_end + 0.6)
    add(sfx, noise(0.03, 1, 0.5, 16), t_end + 0.6 + 1.1)
    add(sfx, bell(midi(96), 0.6, 0.15), t_end + 0.6 + 1.12)

    # music: ducked under the voice, replaced by a low drone during the catch
    music = music_box(total)
    speaking = np.zeros(n, dtype=np.float32)
    for ln in lines:
        speaking[int(ln["start"] * SR): int(ln["end"] * SR)] = 1
    gain = 0.55 - 0.3 * base.smooth_curve(speaking, 0.25)
    gap = np.ones(n, dtype=np.float32)
    gap[int(l7 * SR): int((sc["midnight"][0] + 0.2) * SR)] = 0
    gap[int((g0 + 0.3) * SR): int(ign * SR)] = 0.35  # quieter during slow-mo
    gain *= base.smooth_curve(gap, 0.5)
    fade = np.ones(n, dtype=np.float32)
    fade[-int(1.5 * SR):] = np.linspace(1, 0, int(1.5 * SR))
    music = music * gain * fade
    dl = sc["midnight"][0] + 0.2 - l7
    tt = np.arange(int(dl * SR)) / SR
    drone = (np.sin(2 * np.pi * 110 * tt) + 0.6 * np.sin(2 * np.pi * 164.8 * tt)) * (0.7 + 0.3 * np.sin(tt * 2))
    drone *= np.minimum(1, tt / 1.0) * np.minimum(1, (dl - tt) / 0.8)
    add(sfx, (drone * 0.05).astype(np.float32), l7)

    out = voice + music * 0.55 + sfx
    return out / (np.max(np.abs(out)) / 0.95)


# ============================================================================
# Edit sheet: where each technique appears
# ============================================================================
def write_edit_sheet(path, ctx):
    sc, f = ctx["scenes"], lambda x: f"{int(x // 60)}:{x % 60:04.1f}"
    rows = [
        ("Script", "0:00.0", "Original rhyming story in couplets, told like a bedtime tale (`SCRIPT` in the code)"),
        ("Intro Effect", "0:00.0", "Pixel 'PIP' logo drops in letter by letter, 'EPISODE 2' types on, an iris opens onto the town"),
        ("B-roll", f(sc["town"][0]), "Wide shots of the snowy town and dark houses set the scene"),
        ("Camera Movement: pan", f(sc["town"][0]), "Slow pan across the rooftops while the narrator says the star went dark"),
        ("Camera Movement: zoom", f(L(ctx, 1)), "Push-in from the wide town to Pip's tiny antenna: 'one tiny spark'"),
        ("Lower Third", f(L(ctx, 1)), "Name tag: 'PIP / Tiny robot, big heart'"),
        ("Transitions: crossfade", f(sc["kids"][0]), "Town dissolves into the children"),
        ("Camera Angle: low angle", f(sc["kids"][0]), "Ground-level shot looking up past the children to the dark star"),
        ("Camera Movement: tilt", f(sc["kids"][0]), "Camera tilts up from the kids to the empty star"),
        ("Transitions: whip pan", f(sc["idea"][0]), "Fast motion-blurred swipe to Pip"),
        ("Camera Angle: close-up", f(sc["idea"][0]), "Tight shot on Pip's face for his line"),
        ("Motion Graphics", f(ctx["idea_word"]), "Light-bulb icon with spinning rays pops over Pip's head"),
        ("Text Effects: pop", f(ctx["idea_word"]), "'IDEA!' bounces in with overshoot and a wobble"),
        ("Transitions: wipe", f(sc["climb"][0]), "Diagonal snowy wipe into the climb"),
        ("Camera Movement: tracking", f(sc["climb"][0]), "Camera follows Pip branch by branch up the tree"),
        ("Animation Effects", f(sc["climb"][0]), "Heavy wind-blown snow, hopping climb, twinkling lights"),
        ("Speed Ramping", f(ctx["gift0"]), "Time slows to quarter speed as Pip's light floats to the star (snow slows too), then snaps back"),
        ("Visual Effects (VFX)", f(ctx["ignite_t"]), "Glowing light orb with particle trail; star ignites with flash, bloom and rays"),
        ("Keyframing", f(ctx["gift0"]), "Every move uses keyframes with easing (`Track` class): camera, brightness flash, letters, meters"),
        ("Sound Design: cinematic hit", f(L(ctx, 7)), "Riser then a deep boom on 'But there was a catch'"),
        ("Text Effects: slam", f(L(ctx, 7)), "'BUT THERE WAS A CATCH...' letters slam in with screen shake"),
        ("Color Grading", f(L(ctx, 7)), "World drains to grey-blue as Pip loses power; later warms to gold"),
        ("Camera Movement: rotation", f(L(ctx, 7)), "Tilted (dutch) angle while things go wrong"),
        ("Motion Graphics", f(L(ctx, 8)), "Battery meter drains from 100% to 0%, blinking red"),
        ("Transitions: dip to black", f(sc["midnight"][0]), "Fade through black to midnight, with clock chimes"),
        ("Lower Third", f(sc["midnight"][0]), "'12:00 AM / Christmas Day' with an animated clock icon"),
        ("Visual Effects (VFX)", f(L(ctx, 12)), "Wish sparkles float from each child to the star"),
        ("Visual Effects (VFX)", f(sc["return"][0]), "Golden beam of light from the star into Pip"),
        ("Motion Graphics", f(L(ctx, 14)), "Battery refills in gold"),
        ("Transitions: flash", f(sc["merry"][0]), "White flash as Pip wakes up"),
        ("Text Effects: wave", f(L(ctx, 15)), "'MERRY CHRISTMAS!' letters bounce in red and green"),
        ("Color Grading", f(sc["merry"][0]), "Warm golden grade for the happy ending"),
        ("Outro Effect", f(ctx["lines"][-1]["end"]), "Iris closes on Pip, end card with subscribe-button animation"),
        ("Voice-over", "whole video", "Kokoro TTS: narrator 'bf_emma', Pip 'am_puck' pitched up"),
        ("Subtitles", "whole video", "Word-by-word captions; narrator words light up yellow, Pip's cyan"),
        ("Sound Design", "whole video", "Winter wind, whooshes on transitions, chimes, power-down/up tones, music ducking under voice"),
    ]
    with open(path, "w") as fh:
        fh.write("# Edit sheet: Pip and the Last Christmas Light\n\n")
        fh.write("Where each editing technique appears in the episode.\n\n")
        fh.write("| Technique | Time | What happens |\n|---|---|---|\n")
        for a, b, c in rows:
            fh.write(f"| {a} | {b} | {c} |\n")


# ============================================================================
# Main
# ============================================================================
def build_ctx(lines, scenes, order, total):
    ctx = dict(lines=lines, scenes=scenes, order=order, total=total)
    ctx["caps"] = {ln["i"]: base.caption_groups(word_times(ln)) for ln in lines}
    ctx["no_subs"] = {7, 15}  # these lines get big text effects instead
    ctx["idea_word"] = next(a for w, a, _ in word_times(lines[4]) if w.lower().startswith("idea"))
    # speed ramp: real time -> visual time
    g0 = scenes["catch"][0]
    l7 = lines[7]["start"]
    speed = Track((g0, 0.6), (g0 + 0.3, 0.25), (l7 - 1.0, 0.25, "lin"), (l7 - 0.75, 1.0))
    grid = np.arange(0, total + 1, 1 / FPS)
    sp = np.array([speed(x) for x in grid])
    vt = np.concatenate([[0], np.cumsum(sp[:-1]) / FPS])
    ctx["vtime"] = lambda t: float(np.interp(t, grid, vt))
    ctx["gift0"] = g0
    ctx["vt_gift0"] = ctx["vtime"](g0)
    ctx["ignite_t"] = float(np.interp(ctx["vt_gift0"] + 0.56, vt, grid))
    ctx["speed"] = speed
    return ctx


def render_frame(t, ctx):
    order, scenes = ctx["order"], ctx["scenes"]
    idx = max(i for i, n in enumerate(order) if scenes[n][0] <= t) if t >= 0 else 0
    name = order[idx]
    frame, r = render_scene(name, t, ctx)
    if name == "outro":
        render_cache["outro_cam"] = r["cam"]
    kind, dur = TRANSITIONS.get(name, (None, 0))
    st = t - scenes[name][0]
    if kind and st < dur and idx > 0:
        prev, _ = render_scene(order[idx - 1], t, ctx)
        frame = transition(kind, prev, frame, st / dur)
    d = ImageDraw.Draw(frame)
    # letterbox bars while time is slowed
    sp = ctx["speed"](t)
    if sp < 0.999:
        bar = int((1 - sp) / 0.75 * 170)
        d.rectangle([0, 0, W, bar], fill=(0, 0, 0))
        d.rectangle([0, H - bar, W, H], fill=(0, 0, 0))
    # lower thirds
    l1 = ctx["lines"][1]
    lower_third(d, "PIP", "Tiny robot, big heart", t - l1["start"] - 0.2, l1["end"] - l1["start"] + 1.0)
    k0 = scenes["kids"][0]
    lower_third(d, "CHRISTMAS EVE", "11:40 PM \u00b7 Snowbrook", t - k0 - 0.3, 3.2)
    m0 = scenes["midnight"][0]
    lower_third(d, "12:00 AM", "Christmas Day", t - m0 - 0.6, 3.6, icon="clock")
    draw_subtitles(d, t, ctx, r.get("sub_y", 1060))
    frame = draw_intro(frame, t, ctx)
    frame = draw_end(frame, t, ctx)
    return frame


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", type=Path, default=HERE.parent / "pip-moon" / "models")
    ap.add_argument("--out", type=Path, default=HERE / "output" / "pip_ep2_last_christmas_light.mp4")
    ap.add_argument("--preview", type=str, default=None, help="comma-separated times: save preview frames only")
    args = ap.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    work = args.out.parent / "work"

    print("1/4 Voice-over (Kokoro TTS)")
    lines, scenes, order, total = synth_voices(args.models, work / "voice_cache")
    ctx = build_ctx(lines, scenes, order, total)
    print(f"    {total:.1f}s: " + ", ".join(f"{n}@{scenes[n][0]:.1f}" for n in order))

    if args.preview:
        for x in args.preview.split(","):
            p = args.out.with_name(f"preview_{float(x):05.1f}.png")
            render_frame(float(x), ctx).save(p)
            print("preview ->", p)
        return

    print("2/4 Music + sound design")
    wav = work / "mix.wav"
    write_wav(wav, mix_audio(ctx, total))
    write_edit_sheet(args.out.parent / "edit_sheet.md", ctx)
    with open(args.out.with_suffix(".srt"), "w") as fh:
        ts = lambda x: f"00:{int(x // 60):02d}:{int(x % 60):02d},{int(x * 1000 % 1000):03d}"  # noqa: E731
        for k, ln in enumerate(lines, 1):
            fh.write(f"{k}\n{ts(ln['start'])} --> {ts(ln['end'])}\n{ln['text']}\n\n")

    print("3/4 + 4/4 Rendering frames and encoding")
    nframes = int(total * FPS)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-i", str(wav), "-c:v", "libx264", "-preset", "medium", "-crf", "20",
           "-pix_fmt", "yuv420p", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k",
           "-ar", "48000", "-shortest", "-movflags", "+faststart", str(args.out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(nframes):
        proc.stdin.write(render_frame(i / FPS, ctx).tobytes())
        if i % 150 == 0:
            print(f"    frame {i}/{nframes}")
    proc.stdin.close()
    proc.wait()
    print("done ->", args.out)


if __name__ == "__main__":
    main()
