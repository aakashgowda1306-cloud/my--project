// Renders the lower-third styles in styles/ to video, frame by frame.
//
//   node render.js                     render every style, then the gallery
//   node render.js 03-neon 05-editorial  render only those styles (and the gallery)
//
// A style can set its length with <meta name="duration" content="10"> (seconds);
// the default is 5.
//
// For each style NAME, writes to out/:
//   NAME.mov          ProRes 4444 with alpha: drop straight onto footage in any NLE
//   NAME.webm         VP9 with alpha: small, for web or lighter editors
//   NAME-preview.mp4  H.264 over stand-in footage, for quick review
// Plus out/gallery.mp4 and out/gallery.png comparing every style side by side.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const FPS = 30, DEFAULT_SECONDS = 5, W = 1920, H = 1080;
const STYLES = path.join(__dirname, 'styles');
const OUT = path.join(__dirname, 'out');
const LABEL_FONT = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf';

const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const allStyles = () => fs.readdirSync(STYLES)
  .filter(f => f.endsWith('.html') && !f.startsWith('_'))
  .map(f => f.replace(/\.html$/, ''))
  .sort();

async function open(browser, file) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto('file://' + path.join(STYLES, file));
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map(f => f.load().catch(() => {})));
    await document.fonts.ready;
    document.getAnimations().forEach(a => a.pause());
  });
  return page;
}

async function renderStyle(browser, name, bg) {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), `lt-${name}-`));
  const page = await open(browser, `${name}.html`);
  const seconds = await page.evaluate(d =>
    Number(document.querySelector('meta[name=duration]')?.content) || d, DEFAULT_SECONDS);
  for (let i = 0; i < FPS * seconds; i++) {
    const ms = (i / FPS) * 1000;
    await page.evaluate(t => {
      document.getAnimations().forEach(a => (a.currentTime = t));
      if (window.seek) window.seek(t);
    }, ms);
    await page.screenshot({
      path: path.join(frames, `f${String(i).padStart(4, '0')}.png`),
      omitBackground: true,
    });
  }
  await page.close();

  const seq = ['-framerate', String(FPS), '-i', path.join(frames, 'f%04d.png')];
  ff([...seq, '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le',
      '-vendor', 'apl0', path.join(OUT, `${name}.mov`)]);
  ff([...seq, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24',
      '-auto-alt-ref', '0', path.join(OUT, `${name}.webm`)]);
  ff(['-loop', '1', '-framerate', String(FPS), '-i', bg, ...seq,
      '-filter_complex', '[0][1]overlay=format=auto:shortest=1,format=yuv420p',
      '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart',
      path.join(OUT, `${name}-preview.mp4`)]);
  fs.rmSync(frames, { recursive: true, force: true });
  console.log(`  rendered ${name} (${seconds}s)`);
}

const duration = file => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries',
  'format=duration', '-of', 'default=nw=1:nk=1', file]).toString());

function gallery(names) {
  // Up to 6 styles in a 3x2 grid, each labelled. Shorter clips hold their
  // last (empty) frame until the longest one finishes.
  const cols = 3, tw = W / cols, th = H / 2;
  const shown = names.slice(0, 6);
  const files = shown.map(n => path.join(OUT, `${n}-preview.mp4`));
  const longest = Math.max(...files.map(duration));
  const inputs = files.flatMap(f => ['-i', f]);
  const esc = s => s.replace(/[:\\']/g, m => '\\' + m);
  const cells = shown.map((n, i) =>
    `[${i}]tpad=stop_mode=clone:stop_duration=${longest},scale=${tw}:${th},drawtext=fontfile=${LABEL_FONT}:text='${esc(n)}':` +
    `x=24:y=22:fontsize=28:fontcolor=white@0.85:box=1:boxcolor=black@0.45:boxborderw=10[v${i}]`);
  const layout = shown.map((_, i) => `${(i % cols) * tw}_${Math.floor(i / cols) * th}`).join('|');
  const stack = shown.map((_, i) => `[v${i}]`).join('') +
    `xstack=inputs=${shown.length}:layout=${layout}:fill=black,format=yuv420p[g]`;
  ff([...inputs, '-filter_complex', [...cells, stack].join(';'), '-map', '[g]', '-t', String(longest),
      '-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart', path.join(OUT, 'gallery.mp4')]);
  ff(['-ss', '2.5', '-i', path.join(OUT, 'gallery.mp4'), '-frames:v', '1', path.join(OUT, 'gallery.png')]);
  console.log('  rendered gallery');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2);
  const names = wanted.length ? wanted : allStyles();
  const browser = await chromium.launch();

  const bg = path.join(os.tmpdir(), 'lt-preview-bg.png');
  const bgPage = await open(browser, '_preview-bg.html');
  await bgPage.screenshot({ path: bg });
  await bgPage.close();

  for (const name of names) await renderStyle(browser, name, bg);
  await browser.close();

  const all = allStyles().filter(n => fs.existsSync(path.join(OUT, `${n}-preview.mp4`)));
  gallery(all);
})();
