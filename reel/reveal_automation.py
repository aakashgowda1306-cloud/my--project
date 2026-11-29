"""Volume automation that follows the picture: the music sits back while the
screen is dark, dips just before each cut (the dip-to-black), then lifts as the
new image comes up and settles. Shared by make_song.py and fit_song.py."""
import numpy as np

SR = 48000
DUR = 18.5
SUBJECT_IN = (1.3, 2.15)                   # subject fades in during the intro
CUTS = [2.2, 6.2, 10.2, 14.2]              # countdown cuts: 03, 02, 01, finale


def db(x):
    return 10 ** (x / 20)


def reveal_envelope(n, sr=SR, base_db=-2.5, intro_db=-8.0, lift_db=2.5, finale_db=1.5):
    """Gain curve (linear, length n). Returns (gain, accent_times)."""
    t = np.arange(n) / sr
    g = np.full(n, base_db, np.float64)
    # intro: quiet, rising with the subject's fade-in
    a, b = SUBJECT_IN
    ramp = np.clip((t - a) / (b - a), 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    g = np.where(t < b, intro_db + (base_db - intro_db) * ramp, g)
    for i, c in enumerate(CUTS):
        # short dip into the cut (matches the visual dip to black)
        dip = np.exp(-((t - (c - 0.08)) / 0.12) ** 2) * -4.0
        # lift as the image comes up, settling over ~1.6s
        lt = t - c
        up = np.where(lt >= 0, (1 - np.exp(-lt / 0.12)) * np.exp(-lt / 1.6), 0.0)
        lift = lift_db + (1.0 if i == len(CUTS) - 1 else 0.0)
        g = g + dip + up * lift
    # finale sits a little higher overall, then the picture fades out
    g = g + np.clip((t - CUTS[-1]) / 0.6, 0, 1) * finale_db
    gain = db(g) * np.clip((DUR - t) / 1.0, 0, 1) * np.clip(t / 0.15, 0, 1)
    accents = [b - 0.05] + CUTS               # moments the image comes up
    return gain, accents
