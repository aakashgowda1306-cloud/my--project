# Pip Episode 2: The Last Christmas Light

A 60-second vertical Short (1080x1920, 30 fps). Everything is generated with free tools on a normal computer (no GPU needed):
Kokoro TTS for the voices, NumPy for the music and sound effects, Pillow for the pixel art and FFmpeg for the encode.

The episode is a practice piece for the core video-editing techniques: camera angles and movement, keyframing,
speed ramping, transitions, colour grading, VFX, motion graphics, text effects, lower thirds, B-roll, intro and outro,
sound design, voice-over and subtitles. `output/edit_sheet.md` lists the timestamp where each one appears.

## Make it

It reuses Pip's sprite and the audio helpers from `../pip-moon`, so set that folder up first (see its README).

```
cd pip-ep2
python make_episode2.py --models ../pip-moon/models
```

Output: `output/pip_ep2_last_christmas_light.mp4`, plus `.srt` subtitles and `edit_sheet.md`.
To check single frames quickly: `python make_episode2.py --preview 3,24.6,50`.

## Change it

- **Script**: edit `SCRIPT` at the top. Scene names decide what is drawn; timings follow the voice automatically.
- **Transitions**: `TRANSITIONS` (crossfade, whip, wipe, dip, flash).
- **Colour grades**: `COOL`, `DESAT`, `NEUTRAL`, `GOLDEN` (warmth, saturation, brightness, contrast).
- **Camera moves**: each scene sets keyframes with `Track((time, (x, y, zoom)), ...)`.
