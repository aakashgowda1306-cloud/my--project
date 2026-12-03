// Renders lower-third.html to video, frame by frame.
// Usage: node my-videos/render.js
// Output (in my-videos/):
//   lower-third.mov          ProRes 4444 with alpha, drop straight onto footage
//   lower-third.webm         VP9 with alpha, for web/lightweight editors
//   lower-third-preview.mp4  H.264 over a dark background, for quick review
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const FPS = 30;
const SECONDS = 5;
const W = 1920, H = 1080;
const dir = __dirname;

(async () => {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-frames-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto('file://' + path.join(dir, 'lower-third.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getAnimations().forEach(a => a.pause()));

  const total = FPS * SECONDS;
  for (let i = 0; i < total; i++) {
    const ms = (i / FPS) * 1000;
    await page.evaluate(t => document.getAnimations().forEach(a => (a.currentTime = t)), ms);
    await page.screenshot({
      path: path.join(frames, `f${String(i).padStart(4, '0')}.png`),
      omitBackground: true,
    });
  }
  await browser.close();

  const input = ['-y', '-framerate', String(FPS), '-i', path.join(frames, 'f%04d.png')];
  const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);

  ff([...input, '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le',
      '-vendor', 'apl0', path.join(dir, 'lower-third.mov')]);
  ff([...input, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24',
      '-auto-alt-ref', '0', path.join(dir, 'lower-third.webm')]);
  ff(['-y', '-f', 'lavfi', '-i', `color=c=0x2a3340:s=${W}x${H}:r=${FPS}:d=${SECONDS}`,
      ...input.slice(1),
      '-filter_complex', '[0][1]overlay=format=auto,format=yuv420p',
      '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', '-t', String(SECONDS),
      path.join(dir, 'lower-third-preview.mp4')]);

  fs.rmSync(frames, { recursive: true, force: true });
  console.log('Rendered', total, 'frames');
})();
