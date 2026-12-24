// Pip the Robot: starry sky background and an interactive pixel Pip.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("year").textContent = new Date().getFullYear();

  // ---------------------------------------------------------------- sky
  const sky = document.getElementById("sky");
  const sctx = sky.getContext("2d");
  const PX = 4; // one "pixel" in the sky = 4 screen pixels
  let stars = [];
  let shooting = null;

  function resizeSky() {
    sky.width = Math.ceil(window.innerWidth / PX);
    sky.height = Math.ceil(window.innerHeight / PX);
    const count = Math.round((sky.width * sky.height) / 260);
    stars = Array.from({ length: count }, () => ({
      x: Math.floor(Math.random() * sky.width),
      y: Math.floor(Math.random() * sky.height * 0.85),
      phase: Math.random() * Math.PI * 2,
      big: Math.random() > 0.9,
    }));
  }

  function drawSky(t) {
    sctx.clearRect(0, 0, sky.width, sky.height);
    for (const s of stars) {
      const tw = reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(t / 600 + s.phase);
      const c = Math.round(120 + 135 * tw);
      sctx.fillStyle = `rgb(${c},${c},${Math.min(255, c + 25)})`;
      sctx.fillRect(s.x, s.y, 1, 1);
      if (s.big && tw > 0.75) {
        sctx.fillStyle = `rgba(${c},${c},255,0.45)`;
        sctx.fillRect(s.x - 1, s.y, 1, 1); sctx.fillRect(s.x + 1, s.y, 1, 1);
        sctx.fillRect(s.x, s.y - 1, 1, 1); sctx.fillRect(s.x, s.y + 1, 1, 1);
      }
    }
    if (!reduceMotion) {
      if (!shooting && Math.random() < 0.003) {
        shooting = { x: Math.random() * sky.width * 0.7, y: Math.random() * sky.height * 0.3, life: 0 };
      }
      if (shooting) {
        shooting.life += 1;
        for (let k = 0; k < 6; k++) {
          sctx.fillStyle = `rgba(255,250,220,${1 - k / 6})`;
          sctx.fillRect(Math.round(shooting.x + shooting.life * 2 - k * 2), Math.round(shooting.y + shooting.life - k), 1, 1);
        }
        if (shooting.life > 40) shooting = null;
      }
    }
  }

  // ---------------------------------------------------------------- Pip
  const PAL = {
    k: "#222034", w: "#d6deec", g: "#96a0b8", s: "#16223a",
    r: "#ff505a", R: "#782832", o: "#ffaa3c", O: "#785028", d: "#5a6078",
  };
  const EYE = "#6ef0ff";
  const W13 = "w".repeat(13), S11 = "s".repeat(11), W11 = "w".repeat(11);
  const MAP = [
    "........r........", ".......rrr.......", "........k........", "........k........",
    "..kkkkkkkkkkkkk..", `.k${W13}k.`,
    `.kw${S11}wk.`, `.kw${S11}wk.`, `.kw${S11}wk.`, `.kw${S11}wk.`, `.kw${S11}wk.`, `.kw${S11}wk.`,
    `.kg${W11}gk.`, "..kkkkkkkkkkkkk..", "....kdddddddk....", "...kkkkkkkkkkk...",
    "...kwwwwwwwwgk...", "...kwwwoowwwgk...", "...kwwwoowwwgk...", "...kwwwwwwwwgk...",
    "...kggggggggkk...", "...kkkkkkkkkkk...", "....kdk...kdk....", "....kdk...kdk....",
    "...kkdk...kdkk...", "...kkkk...kkkk...",
  ];
  const OX = 3;
  const ARMS = {
    down: [[2, 17], [1, 18], [1, 19]],
    up: [[2, 16], [1, 15], [0, 14], [0, 13]],
    out: [[2, 17], [1, 17], [0, 17], [-1, 17]],
  };

  const canvas = document.getElementById("pip-canvas");
  const ctx = canvas.getContext("2d");
  const button = document.getElementById("pip");
  const bubble = document.getElementById("bubble");
  let look = 0;
  let mood = "normal";
  let moodUntil = 0;
  let waveUntil = 0;

  function px(x, y, col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }

  function drawPip(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const antennaOn = reduceMotion || (t / 500) % 1 < 0.6;
    const chestOn = reduceMotion || (t / 770) % 1 < 0.7;
    MAP.forEach((row, y) => {
      [...row].forEach((c, x) => {
        if (c === ".") return;
        if (c === "r" && !antennaOn) c = "R";
        if (c === "o" && !chestOn) c = "O";
        px(x + OX, y, PAL[c]);
      });
    });
    const e = (x, y) => px(x + OX + look, y, EYE);
    const m = t < moodUntil ? mood : "normal";
    const blink = m === "normal" && !reduceMotion && (t / 3100) % 1 < 0.04;
    if (m === "happy") {
      for (const cx of [6, 10]) { e(cx, 7); e(cx - 1, 8); e(cx + 1, 8); }
      e(7, 10); e(8, 11); e(9, 10);
    } else if (m === "surprised") {
      for (const cx of [5, 10]) for (let dy = 0; dy < 3; dy++) { e(cx, 7 + dy); e(cx + 1, 7 + dy); }
      e(8, 10); e(8, 11);
    } else if (blink) {
      for (const cx of [5, 10]) { e(cx, 9); e(cx + 1, 9); }
    } else {
      for (const cx of [5, 10]) for (let dy = 0; dy < 3; dy++) { e(cx, 7 + dy); e(cx + 1, 7 + dy); }
    }
    const waving = t < waveUntil;
    const right = waving ? ((t / 220) % 1 < 0.5 ? "up" : "out") : "down";
    const arm = (pts, mirror) => pts.forEach(([x, y], i) => {
      const ax = mirror ? OX + 16 - x : OX + x;
      px(ax, y, i === pts.length - 1 ? PAL.k : PAL.g);
    });
    arm(ARMS.down, false);
    arm(ARMS[right], true);
  }

  // Pip's eyes follow the pointer
  window.addEventListener("pointermove", (ev) => {
    const r = canvas.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    look = Math.abs(dx) < 60 ? 0 : dx > 0 ? 1 : -1;
  });

  const LINES = [
    "Hi! I'm Pip!",
    "I touched the moon once. Well, sort of.",
    "Do you have any spare tape?",
    "Next stop: the stars!",
    "Beep boop! That means hello.",
    "Rockets are just boxes with big dreams.",
    "Follow me for more adventures!",
    "My antenna blinks when I have an idea. It's blinking right now!",
  ];
  let lineIdx = 0;
  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove("pop");
    void bubble.offsetWidth; // restart the animation
    bubble.classList.add("pop");
  }
  button.addEventListener("click", () => {
    lineIdx = (lineIdx + 1) % LINES.length;
    say(LINES[lineIdx]);
    const now = performance.now();
    mood = Math.random() < 0.3 ? "surprised" : "happy";
    moodUntil = now + 1600;
    waveUntil = now + 1600;
  });

  // ---------------------------------------------------------------- loop
  resizeSky();
  window.addEventListener("resize", resizeSky);
  waveUntil = performance.now() + 2000; // wave hello on arrival
  moodUntil = waveUntil; mood = "happy";

  function frame(t) {
    drawSky(t);
    drawPip(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// Only one episode plays at a time.
document.querySelectorAll("video").forEach((v, _, all) => {
  v.addEventListener("play", () => all.forEach((o) => { if (o !== v) o.pause(); }));
});
