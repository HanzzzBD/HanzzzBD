// The pencil every card is drawn with: hand-wobbled lines, hatching, clouds, birds and the "line boil"
// of hand-drawn animation. Used by the cards in this folder and by tools/build.mjs.
// Everything is plain paths: an SVG filter would be cheaper to write, but browsers redraw an animated
// SVG image in full on every frame, and a turbulence filter makes that stutter.

export const C = {
  paper: "#f8f8f6", shade: "#efefec", ink: "#38383c", mid: "#5f5f66", soft: "#8d8d94", faint: "#c6c6ca",
};

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
export const TITLE = "Zen Antique";
export const HAND = "Klee One";
// Google Fonts subsets a face to just the glyphs in `text`, so each SVG embeds a few KB.
export async function fontFace(family, text) {
  const weight = family === HAND ? 600 : 400;
  const fam = family.replace(/ /g, "+") + (family === HAND ? ":wght@600" : "");
  const glyphs = [...new Set(text)].join("");
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${fam}&text=${encodeURIComponent(glyphs)}`, { headers: { "User-Agent": UA } })).text();
    const src = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!src) return ""; // fall back to the system stack rather than failing the whole workflow
    const buf = Buffer.from(await (await fetch(src)).arrayBuffer());
    return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${buf.toString("base64")}) format('woff2')}`;
  } catch {
    return "";
  }
}
export const fonts = async (title, hand) => (await Promise.all([title && fontFace(TITLE, title), hand && fontFace(HAND, hand)])).filter(Boolean).join("");

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n1 = (n) => +n.toFixed(1);

// ---------- styles shared by every card ----------
// Boil frames flip with visibility, not opacity: hidden frames are then skipped instead of composited.
export const css = (rest = "") => `.t{font-family:'Zen Antique','Hiragino Mincho ProN',Georgia,serif}
.b{font-family:'Klee One','Segoe Print','Comic Sans MS',cursive;font-weight:600}
.k1,.k2,.f1{visibility:hidden}
.k0,.k1,.k2{animation:k .66s steps(1) infinite}.k1{animation-delay:-.44s}.k2{animation-delay:-.22s}
@keyframes k{0%{visibility:visible}33.4%,100%{visibility:hidden}}
.sw{animation:sw 4s ease-in-out infinite alternate}
@keyframes sw{from{transform:rotate(calc(var(--a)*-1))}to{transform:rotate(var(--a))}}
.dr{animation:dr 9s ease-in-out infinite alternate}
@keyframes dr{from{transform:translateX(0)}to{transform:translate(var(--x),var(--y,0px))}}
.go{animation:go 60s linear infinite}
@keyframes go{to{transform:translateX(var(--x))}}
.tw{animation:tw 4s ease-in-out infinite}
@keyframes tw{50%{opacity:.15}}
.f0,.f1{animation:f .7s steps(1) infinite}.f1{animation-delay:-.35s}
@keyframes f{0%{visibility:visible}50%,100%{visibility:hidden}}
.up{opacity:0;animation:up .7s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
${rest}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.up{opacity:1}.mo{display:none}}`;

// ---------- random ----------
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- geometry ----------
// Points every `step` px; `marks` collects where the original corners ended up.
function resample(pts, step, marks = []) {
  const out = [pts[0]];
  marks.push(0);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const k = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = 1; j <= k; j++) out.push([x0 + ((x1 - x0) * j) / k, y0 + ((y1 - y0) * j) / k]);
    marks.push(out.length - 1);
  }
  return out;
}
// Catmull-Rom through the points, sampled.
export function spline(pts, per = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export const arc = (cx, cy, rx, ry, a0 = 0, a1 = 360, n = 28) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const toPath = (pts, close) => {
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  if (pts.length === 2) return `${d}L${n1(pts[1][0])} ${n1(pts[1][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [a, b] = pts[i + 1];
    d += i === pts.length - 2 && !close ? `Q${n1(x)} ${n1(y)} ${n1(a)} ${n1(b)}` : `Q${n1(x)} ${n1(y)} ${n1((x + a) / 2)} ${n1((y + b) / 2)}`;
  }
  return d;
};

// ---------- the pencil ----------
// `r` decides what is drawn (the same in every boil frame), `j` how the hand shakes (different in each).
export class Pencil {
  constructor(seed, frame = 0) { this.r = rng(seed); this.j = rng(seed * 97 + frame * 13 + 5); this.items = []; }
  between(a, b) { return a + (b - a) * this.r(); }
  shake(pts, amp) {
    const { j } = this, len = pts.length;
    const p = [j() * 7, j() * 7, j() * 7, j() * 7], f1 = 0.25 + j() * 0.25, f2 = 0.7 + j() * 0.5;
    return pts.map(([x, y], i) => [
      x + amp * (Math.sin(i * f1 + p[0]) * 0.7 + Math.sin(i * f2 + p[1]) * 0.4),
      y + amp * (Math.sin(i * f1 + p[2]) * 0.7 + Math.sin(i * f2 + p[3]) * 0.4),
    ]).slice(0, len);
  }
  add(d, w, o, color) {
    const key = `${w}|${o}|${color}`, last = this.items[this.items.length - 1];
    if (last?.key === key) last.d += d;
    else this.items.push({ key, d, w, o, color });
    return this;
  }
  // A line through the points: one firm pass and a lighter one that never quite lands on it.
  // Corners stay sharp unless `smooth` is set or the points already describe a curve (step 999).
  path(pts, { w = 1.5, o = 0.85, amp = 0.7, passes = 2, step = 14, smooth = step >= 999, color = C.ink } = {}) {
    const marks = [], base = resample(pts, step, marks);
    const draw = (a) => {
      const q = this.shake(base, a);
      return smooth ? toPath(q) : marks.slice(1).map((m, i) => { const d = toPath(q.slice(marks[i], m + 1)); return i ? d.replace(/^M[^LQ]*/, "") : d; }).join("");
    };
    this.add(draw(amp), w, o, color);
    if (passes > 1) this.add(draw(amp * 1.7), n1(w * 0.55), n1(o * 0.55), color);
    return this;
  }
  line(x1, y1, x2, y2, opt = {}) {
    const over = opt.over ?? 0, len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = ((x2 - x1) / len) * over, uy = ((y2 - y1) / len) * over;
    return this.path([[x1 - ux, y1 - uy], [x2 + ux, y2 + uy]], opt);
  }
  curve(pts, opt) { return this.path(spline(pts), { step: 9, smooth: true, ...opt }); }
  // Ruled box whose corners overshoot, the way layout sheets are drawn.
  box(x, y, w, h, opt = {}) {
    const o = { over: 5, passes: 1, ...opt };
    return this.line(x, y, x + w, y, o).line(x + w, y, x + w, y + h, o).line(x + w, y + h, x, y + h, o).line(x, y + h, x, y, o);
  }
  oval(cx, cy, rx, ry = rx, opt = {}) {
    const a = this.r() * 360;
    return this.path(arc(cx, cy, rx, ry, a, a + 372, Math.max(14, Math.round(rx / 2.5))), { step: 999, amp: 0.6, ...opt });
  }
  // Paper-coloured shape: hides whatever is behind it.
  fill(pts, color = C.paper) { this.items.push({ fill: color, d: `M${pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join("L")}Z` }); return this; }
  hatch(poly, { angle = -55, gap = 6, w = 0.9, o = 0.5, loose = 4, color = C.ink } = {}) {
    const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const rot = poly.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
    const ys = rot.map((p) => p[1]);
    let d = "";
    for (let y = Math.min(...ys) + gap * 0.5; y < Math.max(...ys); y += gap * (0.75 + this.r() * 0.5)) {
      const xs = [];
      rot.forEach((p, i) => { const q = rot[(i + 1) % rot.length]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); });
      xs.sort((m, k) => m - k);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = xs[i] + this.r() * loose, x1 = xs[i + 1] - this.r() * loose;
        if (x1 - x0 < 2) continue;
        const q = [[x0, y + (this.j() - 0.5) * 1.4], [(x0 + x1) / 2, y + (this.j() - 0.5) * 2], [x1, y + (this.j() - 0.5) * 1.4]].map(([u, v]) => [u * c - v * s, u * s + v * c]);
        d += toPath(q);
      }
    }
    return d ? this.add(d, w, o, color) : this;
  }
  // A bank of cloud: puffs along a flat base, open at the bottom like the reference drawing.
  cloud(x, y, w, h, opt = {}) {
    const n = opt.puffs ?? Math.max(3, Math.round(w / 48)), puffs = [];
    let px = x;
    for (let i = 0; i < n; i++) {
      const pw = (w / n) * this.between(0.75, 1.25), mid = 1 - Math.abs((i + 0.5) / n - 0.5) * 1.5;
      puffs.push({ x: px, w: pw, top: h * Math.max(0.3, mid) * this.between(0.85, 1.1) });
      px += pw;
    }
    // Each puff is its own stroke, from the dip on its left to the dip on its right, bulging a little.
    const dip = (i) => (i <= 0 || i >= n ? 0 : Math.min(puffs[i - 1].top, puffs[i].top) * 0.5);
    const strokes = puffs.map((f, i) => Array.from({ length: 11 }, (_, k) => {
      const t = k / 10, a = Math.PI * t, base = dip(i) * (1 - t) + dip(i + 1) * t;
      return [f.x + f.w * (0.5 - Math.cos(a) * (0.5 + 0.1 * Math.sin(a))), y - base - (f.top - base) * Math.sin(a)];
    }));
    if (opt.fill !== false) this.fill([[x, y], ...strokes.flat(), [px, y]]);
    for (const s of strokes) this.path(s, { step: 999, w: 1.2, o: 0.6, amp: 0.7, ...opt });
    if (opt.base !== false) this.line(x - w * 0.06, y, x + w * 0.42, y + 1, { w: 1, o: 0.4, passes: 1 }).line(x + w * 0.55, y + 5, x + w * 1.04, y + 4, { w: 1, o: 0.35, passes: 1 });
    return this;
  }
  star(x, y, r, o = 0.7) { return this.line(x - r * 0.55, y, x + r * 0.55, y, { w: 1, o, passes: 1, amp: 0.3 }).line(x, y - r, x, y + r, { w: 1.2, o, passes: 1, amp: 0.3 }); }
  toString() {
    return this.items.map((i) => i.fill
      ? `<path d="${i.d}" fill="${i.fill}"/>`
      : `<path d="${i.d}" fill="none" stroke="${i.color}" stroke-width="${i.w}" stroke-opacity="${n1(i.o * 10) / 10}" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
  }
}

// ---------- animation wrappers ----------
export const still = (seed, fn) => { const p = new Pencil(seed); fn(p); return p.toString(); };
// The same drawing traced three times, flipped on ones: the lines breathe.
export const boil = (seed, fn) => [0, 1, 2].map((f) => { const p = new Pencil(seed, f); fn(p); return `<g class="k${f}">${p}</g>`; }).join("");
export const swing = (x, y, deg, dur, inner, delay = 0) => `<g class="sw" style="transform-origin:${x}px ${y}px;--a:${deg}deg;animation-duration:${dur}s;animation-delay:${-delay}s">${inner}</g>`;
export const drift = (dx, dur, inner, dy = 0) => `<g class="dr" style="--x:${dx}px;--y:${dy}px;animation-duration:${dur}s">${inner}</g>`;
let uid = 0;
// Content that leaves on one side and comes back on the other. `inner` has to be drawn within 0..span.
export const loop = (span, dur, inner, dir = -1) => {
  const id = `lp${uid++}`, twin = `<g id="${id}">${inner}</g><use href="#${id}" x="${-dir * span}"/>`;
  return `<g class="go" style="--x:${dir * span}px;animation-duration:${dur}s">${twin}</g>`;
};
export const bird = (s = 1, o = 0.8) => {
  const draw = (d) => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="${n1(1.6 / s)}" stroke-opacity="${o}" stroke-linecap="round"/>`;
  return `<g transform="scale(${s})"><g class="f0">${draw("M-13 -6Q-6 -10 0 0Q6 -10 13 -6")}</g><g class="f1">${draw("M-12 5Q-7 -3 0 0Q7 -3 12 5")}</g></g>`;
};
// A small flock crossing along an SVG path.
export function flock(path, dur, birds, begin = 0) {
  return `<g class="mo">${birds.map(([dx, dy, s], i) => `<g><animateMotion path="${path}" dur="${dur}s" begin="${-begin}s" repeatCount="indefinite"/><g transform="translate(${dx} ${dy})" style="animation-delay:${i * 0.1}s">${bird(s)}</g></g>`).join("")}</g>`;
}
export const leaf = (s = 1, seed = 3) => {
  const p = new Pencil(seed), up = spline([[-14, 5], [-6, -6], [6, -7], [15, -5]]), low = spline([[15, -5], [8, 5], [-3, 8], [-14, 5]]);
  p.fill([...up, ...low]).path(up, { w: 1.3, amp: 0.3, step: 5, passes: 1 }).path(low, { w: 1.3, amp: 0.3, step: 5, passes: 1 }).line(-17, 7, 11, -4, { w: 0.9, amp: 0.3, passes: 1 }).hatch([...up, ...low], { gap: 3, w: 0.7, loose: 1 });
  return `<g transform="scale(${s})">${p}</g>`;
};
// Leaves blown along a path, tumbling as they go: [path, seconds, delay, scale].
export const leaves = (list) => `<g class="mo">${list.map(([path, dur, begin, s], i) => `<g><animateMotion path="${path}" dur="${dur}s" begin="${-begin}s" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="rotate" values="0;70;20;160;110;360" dur="${(dur * 0.8).toFixed(1)}s" repeatCount="indefinite"/>${leaf(s, 3 + i)}</g></g>`).join("")}</g>`;

// ---------- card furniture ----------
// A sheet of paper with a ruled frame, open at the corners.
export const sheet = (W, H, { inset = 14, seed = 11 } = {}) =>
  `<rect width="${W}" height="${H}" rx="6" fill="${C.paper}"/>${boil(seed, (p) => p.box(inset, inset, W - inset * 2, H - inset * 2, { w: 1.4, o: 0.6, over: 8, passes: 2 }))}`;
export const heading = (x, y, title, sub, size = 40) => {
  const w = title.length * size * 0.52;
  return `<text class="t" x="${x}" y="${y}" font-size="${size}" fill="${C.ink}">${esc(title)}</text>${boil(title.length * 7 + 1, (p) => p.curve([[x - 4, y + 14], [x + w * 0.4, y + 11], [x + w, y + 15]], { w: 1.8 }))}${sub ? `<text class="b" x="${x}" y="${y + 42}" font-size="18" fill="${C.mid}">${esc(sub)}</text>` : ""}`;
};
export const svg = (W, H, { label, title, style, defs = "", body }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">
<title>${esc(title)}</title>
<style>${style}</style>
<defs><clipPath id="sheet"><rect width="${W}" height="${H}" rx="6"/></clipPath>${defs}</defs>
<g clip-path="url(#sheet)">
${body}
</g>
</svg>`;
