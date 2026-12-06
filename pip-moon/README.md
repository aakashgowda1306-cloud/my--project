# Pip Wants to Touch the Moon: an AI pixel-art Short

A 32-second vertical (1080x1920) animated Short made **entirely in code** with free tools
that run on your own computer. No GPU, no paid APIs, no editing by hand.

**Finished video:** [`output/pip_moon_short.mp4`](output/pip_moon_short.mp4) (captions also in `output/pip_moon_short.srt`)

| Step | Free tool |
|---|---|
| Voices (narrator + Pip) | Kokoro-82M TTS, ONNX on CPU |
| Music (chiptune) + sound effects | NumPy synthesis, so everything is original and copyright-safe |
| Pixel-art animation + word-by-word captions | Pillow |
| Encoding + loudness (-14 LUFS for YouTube) | FFmpeg |

## Run it on your own computer

You need Python 3.10+ and FFmpeg (Windows: `winget install ffmpeg`, Mac: `brew install ffmpeg`).

```bash
cd pip-moon
pip install -r requirements.txt
python download_models.py
python make_video.py
```

It renders in under a minute on a normal laptop. The output is written to `output/pip_moon_short.mp4`.

## Make a new episode

Edit the `SCRIPT` list at the top of `make_video.py`. Each line is
`(speaker, text, scene, pause_before)`. The video timing, captions and sound effects all follow
the voice automatically. Other things you can change:

- **Voices:** `VOICES`. Try `af_bella`, `bf_emma` or `am_michael`. Kokoro has 50+ voices.
- **Look:** the scene functions (`scene_intro`, `scene_launch`, ...) and the `PIP_MAP` sprite.
- **Check one frame quickly:** `python make_video.py --preview 12.5`
