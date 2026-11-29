#!/usr/bin/env python3
"""Fit a user-supplied song to the reel.

  python3 fit_song.py SONG_FILE START OUT.wav [--sfx sfx_nodrone.wav] [--auto]

SONG_FILE  any audio/video file ffmpeg can read (mp3, m4a, wav, mp4 ...)
START      where in the song to begin, seconds or mm:ss (e.g. 0:42)
--auto     nudge START (within +/-1.5s) so the song's strongest onset
           lands on the first countdown cut at 2.2s
--sfx      sound-design stem to mix under the song (hits, whooshes, wind)

The song gets the same picture-following automation as the original score:
quiet while the screen is dark, a dip into each cut, and a lift as each new
image comes up (reveal_automation.py)."""
import argparse, subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile
from reveal_automation import reveal_envelope, CUTS, SR, DUR


def parse_time(s):
    if ":" in s:
        m, sec = s.split(":")
        return int(m) * 60 + float(sec)
    return float(s)


def decode(path, start, length):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{max(0, start):.3f}", "-t", f"{length:.3f}", "-i", path,
           "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def onset_strength(x):
    mono = x.mean(1)
    sos = signal.butter(2, [60, 4000], btype="band", fs=SR, output="sos")
    e = np.abs(signal.sosfilt(sos, mono))
    hop = 480
    env = e[: len(e) // hop * hop].reshape(-1, hop).mean(1)
    flux = np.maximum(0, np.diff(env, prepend=env[0]))
    return flux, hop


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("song"); ap.add_argument("start"); ap.add_argument("out")
    ap.add_argument("--sfx"); ap.add_argument("--auto", action="store_true")
    ap.add_argument("--sfx-level", type=float, default=0.30)
    a = ap.parse_args()
    start = parse_time(a.start)

    if a.auto:
        # look at the song around START and align its strongest hit to the first cut
        pre = 1.5
        probe = decode(a.song, start - pre, DUR + 2 * pre)
        flux, hop = onset_strength(probe)
        tt = np.arange(len(flux)) * hop / SR
        target = CUTS[0] + pre                     # where the first cut falls in the probe
        win = (tt > target - 1.5) & (tt < target + 1.5)
        best = tt[win][np.argmax(flux[win])]
        start = max(0.0, start + (best - target))
        print(f"auto-aligned start to {start:.2f}s")

    song = decode(a.song, start, DUR)
    n = int(SR * DUR)
    if len(song) < n:
        song = np.vstack([song, np.zeros((n - len(song), 2))])
    song = song[:n]
    song /= np.max(np.abs(song)) + 1e-9
    gain, _ = reveal_envelope(n, SR)
    mix = song * gain[:, None] * 0.85
    if a.sfx:
        sr2, sfx = wavfile.read(a.sfx)
        assert sr2 == SR
        sfx = sfx.astype(np.float64) / 32768
        m = min(len(sfx), n)
        mix[:m] += sfx[:m] * a.sfx_level
    mix = np.tanh(mix * 1.1)
    mix /= np.max(np.abs(mix)) / 0.89
    wavfile.write(a.out, SR, (mix * 32767).astype(np.int16))
    print(f"wrote {a.out} (song from {start:.2f}s)")


if __name__ == "__main__":
    main()
