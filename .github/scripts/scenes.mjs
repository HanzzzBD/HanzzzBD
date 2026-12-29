// The landscapes behind the cards. Each one is drawn at its own origin and moves in its own way,
// so no two sections of the profile look at the same view.
import { arc, boil, C, drift, flock, leaves, loop, Pencil, spline, still, swing } from "./sketch.mjs";

const n1 = (n) => +n.toFixed(1);
const ground = (w, y, h, bumps, r) => spline(Array.from({ length: bumps + 1 }, (_, i) => [(w * i) / bumps, y - r() * h]), 6);

// Rolling hills across the width, nearest last.
export const hills = (w, y, layers, seed = 5) =>
  boil(seed, (p) => {
    layers.forEach(([dy, h, bumps, o]) => {
      const top = ground(w, y + dy, h, bumps, () => p.r());
      p.fill([...top, [w, y + 400], [0, y + 400]]).path(top, { step: 999, w: 1.4, o, amp: 0.8 });
      for (let i = 0; i < bumps * 3; i++) {
        const q = top[Math.floor(p.r() * (top.length - 2))], l = p.between(14, 40);
        p.line(q[0], q[1] + p.between(4, 10), q[0] - l * 0.5, q[1] + l, { w: 0.8, o: o * 0.45, passes: 1 });
      }
    });
  });

// Pine in the reference's manner: a leaning trunk and flat hatched clumps.
export function pine(p, x, y, s = 1) {
  const pt = (a, b) => [x + a * s, y + b * s];
  p.curve([pt(0, 0), pt(4, -30), pt(-3, -62), pt(6, -92)], { w: 2.2 * Math.min(1, s + 0.2) }).curve([pt(6, 0), pt(9, -30), pt(2, -60), pt(8, -88)], { w: 1.2 });
  for (const [a, b, w, h] of [[-4, -46, 26, 9], [18, -62, 24, 9], [-12, -78, 24, 9], [8, -98, 26, 12]]) {
    const blob = arc(...pt(a, b), w * s, h * s, 0, 360, 13).map(([u, v], i) => [u + (i % 2 ? 2.5 : -1.5) * s, v + (i % 3 ? 1.5 : -2) * s]);
    p.fill(blob).path([...blob, blob[0]], { step: 999, w: 1.2, amp: 0.5, passes: 1 }).hatch(blob, { gap: 4 * Math.max(0.7, s), loose: 2 });
  }
}

export function bamboo(w, h) {
  const p0 = new Pencil(40);
  const stalk = (x, wd, o, lean, seed) => (o > 0.6 ? boil : still)(seed, (p) => {
    const at = (t, side) => [x + lean * t * t + side * wd * (1 - t * 0.25), h + 8 - t * (h + 24)];
    const L = [0, 0.25, 0.5, 0.75, 1].map((t) => at(t, -0.5)), R = [0, 0.25, 0.5, 0.75, 1].map((t) => at(t, 0.5));
    p.fill([...spline(L), ...spline(R).reverse()]).curve(L, { w: 1.4, o }).curve(R, { w: 1.4, o });
    for (let t = 0.1 + p.r() * 0.1; t < 1; t += 0.2) {
      const a = at(t, -0.62), b = at(t, 0.62);
      p.line(a[0], a[1], b[0], b[1], { w: 1.6, o, passes: 1, amp: 0.3 }).line(a[0], a[1] + 3, b[0], b[1] + 3, { w: 0.8, o: o * 0.6, passes: 1, amp: 0.3 });
    }
    if (o > 0.6) {
      p.hatch([...spline(R).map(([a, b]) => [a - wd * 0.42, b]), ...spline(R).reverse()], { gap: 4, o: 0.45, loose: 1 });
      for (let i = 0; i < 3; i++) {
        const t = 0.5 + i * 0.17 + p.r() * 0.08, side = p.r() > 0.5 ? 1 : -1, b = at(t, side * 0.5);
        for (let k = 0; k < 4; k++) {
          const a = (side > 0 ? 0 : Math.PI) + (0.1 + k * 0.32) * side, l = p.between(20, 32);
          const tip = [b[0] + Math.cos(a) * l, b[1] + Math.sin(Math.abs(a) > 1.6 ? Math.PI - a : a) * l * 0.9];
          const m = [(b[0] + tip[0]) / 2, (b[1] + tip[1]) / 2], blade = [...spline([b, [m[0], m[1] - 3.5], tip], 3), ...spline([tip, [m[0], m[1] + 3], b], 3)];
          p.fill(blade).path(blade, { step: 999, w: 1, amp: 0.3, passes: 1 }).line(b[0], b[1], (b[0] + tip[0] * 2) / 3, (b[1] + tip[1] * 2) / 3, { w: 0.9, o: 0.6, passes: 1, amp: 0.4 });
        }
      }
    }
  });
  let out = "";
  for (let i = 0; i < 7; i++) out += stalk(p0.between(0, w), p0.between(3, 5), 0.35, p0.between(-8, 10), 41 + i);
  const front = [[26, 9, -6], [70, 11, 8], [116, 8, -5], [160, 12, 9], [206, 9, -8], [244, 11, 6]];
  out += front.map(([x, wd, lean], i) => swing(x, h, 1 + (i % 3) * 0.35, 3.4 + (i % 4) * 0.6, stalk((x * w) / 264, wd, 0.85, lean, 60 + i), i * 0.7)).join("");
  return out + leaves([[`M${w * 0.2} -10C${w * 0.5} ${h * 0.3} ${w * 0.3} ${h * 0.6} ${w * 0.7} ${h + 12}`, 7, 0, 0.45], [`M${w * 0.7} -10C${w} ${h * 0.4} ${w * 0.6} ${h * 0.6} ${w * 0.9} ${h + 12}`, 9, 4, 0.4]]);
}

// One row of swell, scrolling. The row repeats every `span`, so it loops without a jump.
export function swell(span, y, amp, waves, dur, seed, { o = 0.8, dir = -1, depth = 200, foam = true } = {}) {
  const P = span / waves, crest = (u) => Math.pow(Math.abs(Math.sin((Math.PI * u) / P)), 0.7);
  const pts = Array.from({ length: waves * 14 + 1 }, (_, i) => { const u = (span * i) / (waves * 14); return [u, y - amp * (1 - crest(u))]; });
  return loop(span, dur, boil(seed, (p) => {
    p.fill([...pts, [span + 1, y + depth], [0, y + depth]]).path(pts, { step: 999, w: 1.5, o, amp: 0.6 });
    for (let i = 0; i < waves && foam; i++) {
      const x = P * i + P * 0.5;
      for (let k = 0; k < 3; k++) p.curve([[x - P * (0.3 - k * 0.07), y + amp * (0.35 + k * 0.4)], [x, y + amp * (0.72 + k * 0.4)], [x + P * (0.3 - k * 0.07), y + amp * (0.35 + k * 0.4)]], { w: 0.9, o: o * 0.5, passes: 1 });
    }
  }), dir);
}

export const sailboat = (seed = 9) => boil(seed, (p) => {
  const hull = [[-26, 0], [28, 0], [18, 13], [-17, 13]], main = [[2, -52], [27, -7], [2, -7]], jib = [[-2, -46], [-2, -7], [-22, -7]];
  p.line(0, 0, 0, -56, { w: 1.6 });
  for (const s of [main, jib]) p.fill(s).path([...s, s[0]], { w: 1.3 });
  p.hatch(main, { gap: 5 }).fill(hull).path([...hull, hull[0]], { w: 1.6 }).hatch(hull, { gap: 3.5, o: 0.65 });
});

export function sea(w, h) {
  const sun = boil(21, (p) => { p.oval(w * 0.76, h * 0.36, 21, 21, { w: 1.6 }); p.hatch(arc(w * 0.76, h * 0.36, 20, 20), { gap: 6, o: 0.35 }); });
  const boat = drift(26, 7, swing(0, 12, 4, 2.4, sailboat()), -5);
  return `${sun}${loop(w + 60, 40, boil(23, (p) => p.cloud(20, h * 0.36, 90, 24, { base: false }).cloud(200, h * 0.2, 70, 18, { base: false })))}
${swell(320, h * 0.56, 5, 8, 26, 25, { o: 0.45, foam: false })}<g transform="translate(${w * 0.36} ${h * 0.6})">${boat}</g>
${swell(320, h * 0.72, 9, 5, 15, 27, { o: 0.7 })}${swell(400, h * 0.93, 14, 4, 9, 28, { o: 0.9 })}`;
}

export function mill(w, h) {
  const cx = w * 0.62, cy = h * 0.62, R = 42;
  const back = boil(31, (p) => {
    const m = spline([[-5, h * 0.62], [w * 0.2, h * 0.3], [w * 0.32, h * 0.38], [w * 0.5, h * 0.12], [w * 0.8, h * 0.42], [w + 5, h * 0.34]], 6);
    p.path(m, { step: 999, w: 1.2, o: 0.5 });
    for (let i = 3; i < m.length; i += 2) p.line(m[i][0], m[i][1] + 5, m[i][0] - 9, m[i][1] + 24, { w: 0.8, o: 0.22, passes: 1 });
  });
  const hut = boil(32, (p) => {
    const wall = [[28, 74], [116, 74], [116, h + 5], [28, h + 5]], roof = [[14, 78], [40, 38], [104, 38], [130, 78]];
    p.fill(wall).path([[28, 74], [28, h + 5]]).path([[116, 74], [116, h + 5]]).fill(roof).path([...roof, roof[0]], { w: 1.7 });
    for (let i = 0; i < 9; i++) p.line(43 + i * 7.2, 40, 22 + i * 12.6, 77, { w: 0.9, o: 0.5, passes: 1 });
    p.box(46, 92, 22, 24, { over: 2 }).line(57, 92, 57, 116, { w: 1, passes: 1 }).line(46, 104, 68, 104, { w: 1, passes: 1 });
    for (let i = 0; i < 4; i++) p.line(80 + i * 9, 80, 80 + i * 9, h, { w: 0.8, o: 0.35, passes: 1 });
    p.fill([[108, 22], [w, 22], [w, 27], [108, 27]]).line(100, 22, w + 4, 20, { w: 1.5 }).line(100, 28, w + 4, 26, { w: 1.5 });
  });
  const wheel = still(33, (p) => {
    p.fill(arc(0, 0, R, R)).oval(0, 0, R, R, { w: 1.7 }).oval(0, 0, R - 8, R - 8, { w: 1.2 }).oval(0, 0, 5, 5, { w: 1.6 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, c = Math.cos(a), s = Math.sin(a);
      if (i % 2 === 0) p.line(c * 5, s * 5, c * (R - 8), s * (R - 8), { w: 1.4 });
      const pad = [[c * (R - 8) - s * 2, s * (R - 8) + c * 2], [c * (R + 6) - s * 2, s * (R + 6) + c * 2], [c * (R + 6) + s * 3, s * (R + 6) - c * 3], [c * (R - 8) + s * 3, s * (R - 8) - c * 3]];
      p.path([...pad, pad[0]], { w: 1.2, passes: 1, amp: 0.3 }).hatch(pad, { gap: 2.6, loose: 0 });
    }
  });
  const fall = [0, 6, 12, 18].map((dx, i) => `<path d="M${cx + 48 + dx} 27C${cx + 50 + dx} 48 ${cx + 47 + dx} 90 ${cx + 50 + dx} ${h + 4}" fill="none" stroke="${C.ink}" stroke-opacity="${i % 2 ? 0.4 : 0.7}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="${18 + i * 5} ${9 + i * 3}"><animate attributeName="stroke-dashoffset" from="${27 + i * 8}" to="0" dur="${0.6 + i * 0.12}s" repeatCount="indefinite"/></path>`).join("");
  return `${back}${hut}<g transform="translate(${n1(cx)} ${n1(cy)})"><g class="mo2" style="transform-origin:0 0;animation:turn 9s linear infinite">${wheel}</g></g>${fall}${swell(320, h * 0.96, 4, 10, 8, 34, { foam: false, depth: 30 })}`;
}

const skyLantern = (seed) => still(seed, (p) => {
  const body = [[-11, -14], [11, -14], [8, 13], [-8, 13]];
  p.fill(body).curve([[-8, 13], [-13, 0], [-10, -13], [0, -18], [10, -13], [13, 0], [8, 13]], { w: 1.4, amp: 0.4 }).line(-8, 13, 8, 13, { w: 1.6, amp: 0.3 });
  p.hatch([[-7, 2], [7, 2], [7, 12], [-7, 12]], { gap: 3, o: 0.55 }).line(-4, -15, -4, 12, { w: 0.7, o: 0.4, passes: 1 }).line(4, -15, 4, 12, { w: 0.7, o: 0.4, passes: 1 });
});

export function lanternNight(w, h, count = 7) {
  const r = new Pencil(50);
  const lamps = Array.from({ length: count }, (_, i) => {
    const x = (w * (i + 0.5)) / count + r.between(-8, 8), s = r.between(0.55, 1.15), dur = r.between(11, 18);
    return `<g><animateMotion path="M${n1(x)} ${h + 20}C${n1(x + 16)} ${n1(h * 0.65)} ${n1(x - 16)} ${n1(h * 0.35)} ${n1(x + 8)} -24" dur="${n1(dur)}s" begin="${n1(-dur * r.r())}s" repeatCount="indefinite"/><g transform="scale(${n1(s * 10) / 10})">${swing(0, -10, 5, 2.6, skyLantern(51 + i), i)}</g></g>`;
  }).join("");
  const stars = still(58, (p) => { for (let i = 0; i < 7; i++) p.star(p.between(10, w - 10), p.between(12, h * 0.5), p.between(3, 6), 0.5); });
  const town = boil(59, (p) => {
    for (let x = -14; x < w; x += p.between(34, 48)) {
      const bw = p.between(36, 52), y = h - p.between(14, 26), roof = [[x - 5, y], [x + bw * 0.24, y - 15], [x + bw * 0.76, y - 15], [x + bw + 5, y]];
      p.fill([[x, y], [x + bw, y], [x + bw, h + 5], [x, h + 5]]).line(x, y, x, h + 4, { w: 1.1 }).line(x + bw, y, x + bw, h + 4, { w: 1.1 });
      p.fill(roof).path([...roof, roof[0]], { w: 1.4 }).hatch(roof, { gap: 4 }).box(x + bw * 0.36, y + 6, 9, 8, { over: 1, w: 1 });
    }
  });
  return `${stars}${hills(w, h * 0.7, [[0, 24, 5, 0.4]], 57)}${lamps}${town}`;
}

// A local train crossing a stone viaduct above the clouds.
export function viaduct(W, h) {
  const y = h - 66;
  const back = `${hills(W, y - 14, [[-6, 44, 9, 0.35], [6, 24, 12, 0.5]], 71)}`;
  const bridge = boil(72, (p) => {
    p.fill([[0, y], [W, y], [W, y + 12], [0, y + 12]]).line(0, y, W, y, { w: 1.7 }).line(0, y + 12, W, y + 12, { w: 1.4 });
    for (let x = -20; x < W; x += 92) {
      const a = [[x + 14, h + 5], [x + 14, y + 48], ...arc(x + 53, y + 48, 39, 28, 180, 360, 12), [x + 92, y + 48], [x + 92, h + 5]];
      p.path(a, { w: 1.4, step: 26 }).hatch([[x + 1, y + 14], [x + 13, y + 14], [x + 13, h], [x + 1, h]], { gap: 5 });
    }
    for (let x = 60; x < W; x += 184) p.line(x, y, x, y - 50, { w: 1.4 }).line(x - 1, y - 46, x + 20, y - 46, { w: 1.2 });
    p.line(0, y - 44, W, y - 44, { w: 0.8, o: 0.5, passes: 1 });
  });
  const cars = 4, cw = 118, len = cars * (cw + 6);
  const train = boil(73, (p) => {
    for (let c = 0; c < cars; c++) {
      const x = c * (cw + 6), front = c === cars - 1;
      const body = front ? [[x, -36], [x + cw - 16, -36], [x + cw - 3, -20], [x + cw, -7], [x, -7]] : [[x, -36], [x + cw, -36], [x + cw, -7], [x, -7]];
      p.fill(body).path([...body, body[0]], { w: 1.6 }).line(x, -13, x + cw, -13, { w: 1, o: 0.6, passes: 1 });
      for (let i = 0; i < 6 - (front ? 1 : 0); i++) { const q = [[x + 9 + i * 18, -31], [x + 21 + i * 18, -31], [x + 21 + i * 18, -19], [x + 9 + i * 18, -19]]; p.path([...q, q[0]], { w: 1.1, passes: 1, amp: 0.4 }); if ((i + c) % 3) p.hatch(q, { gap: 3, o: 0.6 }); }
      for (const k of [18, 32, cw - 32, cw - 18]) p.oval(x + k, -4, 4.5, 4.5, { w: 1.4, passes: 1 });
      if (c % 2) p.path([[x + 44, -37], [x + 56, -44], [x + 68, -37]], { w: 1.1, passes: 1 });
    }
  });
  const run = `<g class="mo"><g><animateTransform attributeName="transform" type="translate" values="${-len - 40} ${y};${W + 60} ${y};${W + 60} ${y}" keyTimes="0;.82;1" dur="19s" repeatCount="indefinite"/>${train}</g></g>`;
  const clouds = loop(W, 70, boil(74, (p) => { p.cloud(90, h - 2, 220, 34, { base: false }).cloud(520, h + 4, 260, 40, { base: false }).cloud(930, h, 190, 30, { base: false }); }));
  return `${back}${bridge}${run}${clouds}`;
}

// One stall of the market street: tiled roof, split curtain with the sign, a paper lantern.
export function stall(x, y, w, seed) {
  const front = boil(seed, (p) => {
    const roof = [[x - 9, y + 46], [x + 14, y], [x + w - 14, y], [x + w + 9, y + 46]];
    p.fill(roof).curve([[x - 12, y + 45], [x + 3, y + 28], [x + 14, y]], { w: 1.7 }).curve([[x + w + 12, y + 45], [x + w - 3, y + 28], [x + w - 14, y]], { w: 1.7 });
    p.line(x + 12, y, x + w - 12, y, { w: 2, over: 5 }).line(x - 9, y + 46, x + w + 9, y + 46, { w: 1.9, over: 3 }).line(x - 5, y + 52, x + w + 5, y + 52, { w: 1.2 });
    const n = 13;
    for (let i = 1; i < n; i++) { const t = i / n; p.line(x + 14 + (w - 28) * t, y + 3, x - 5 + (w + 10) * t, y + 44, { w: 0.9, o: 0.5, passes: 1 }); }
    p.line(x + 2, y + 52, x + 2, y + 130, { w: 1.4 }).line(x + w - 2, y + 52, x + w - 2, y + 130, { w: 1.4 });
  });
  return front;
}
// A shop curtain: a plain band that carries the sign, slit below into strips that flap in turn.
export function noren(x, y, w, h, seed) {
  const n = 5, cw = w / n, band = h * 0.58;
  const top = boil(seed + 50, (p) => { const q = [[x, y], [x + w, y], [x + w, y + band], [x, y + band]]; p.fill(q, C.shade).line(x, y, x, y + band, { w: 1.2, passes: 1 }).line(x + w, y, x + w, y + band, { w: 1.2, passes: 1 }).line(x - 4, y, x + w + 4, y, { w: 1.6 }); });
  y += band; h -= band;
  return Array.from({ length: n }, (_, i) => {
    const cx = x + i * cw;
    const cloth = boil(seed + i, (p) => {
      const q = [[cx, y - 1], [cx + cw, y - 1], [cx + cw - 1, y + h], [cx + 1, y + h + 1]];
      p.fill(q, C.shade).path([q[1], q[2], q[3], q[0]], { w: 1.2, passes: 1, amp: 0.6 });
    });
    return `<g class="flap" style="transform-origin:${n1(cx + cw / 2)}px ${y}px;animation-delay:${n1(-i * 0.45 - seed * 0.3)}s">${cloth}</g>`;
  }).join("") + top;
}
export const paperLantern = (s, seed) => still(seed, (p) => {
  const e = arc(0, 20 * s, 10 * s, 14 * s);
  p.line(0, 0, 0, 6 * s, { w: 1.2, passes: 1 }).fill(e).path([...e, e[1]], { step: 999, w: 1.3, amp: 0.4 }).line(-6 * s, 6.5 * s, 6 * s, 6.5 * s, { w: 2 }).line(-6 * s, 33.5 * s, 6 * s, 33.5 * s, { w: 2 });
  for (const t of [12, 17, 22, 27]) { const r = 9.6 * s * Math.sqrt(1 - ((t - 20) / 14) ** 2); p.curve([[-r, t * s], [0, t * s + 1.5], [r, t * s]], { w: 0.8, o: 0.5, passes: 1 }); }
  p.line(0, 34 * s, 0, 42 * s, { w: 1.2, passes: 1 });
});

// Pampas grass along the bottom edge, bending in gusts that travel across the field.
export function pampas(W, y, n, seed = 80) {
  const p0 = new Pencil(seed);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = (W * (i + 0.5)) / n;
    out += swing(n1(x), y, 2.6, 2.8, still(seed + i + 1, (p) => {
      for (let k = 0; k < 6; k++) {
        const bx = x + p.between(-24, 24), hgt = p.between(26, 74), lean = p.between(4, 24), tip = [bx + lean, y - hgt];
        p.curve([[bx, y + 6], [bx + lean * 0.25, y - hgt * 0.55], tip], { w: 1.2, o: 0.65, passes: 1 });
        if (hgt > 46) for (let q = 0; q < 6; q++) p.curve([[tip[0] - q * 1.3, tip[1] + q * 3.6], [tip[0] + 6, tip[1] + q * 3.2 - 1], [tip[0] + 12 - q, tip[1] + q * 4 + 4]], { w: 0.9, o: 0.6, passes: 1 });
        else p.curve([[bx + 3, y + 4], [bx - lean * 0.4, y - hgt * 0.4], [bx - lean, y - hgt * 0.7]], { w: 1, o: 0.5, passes: 1 });
      }
    }), n1((n - i) * 0.35 + p0.r() * 0.2));
  }
  return out;
}

// Mountains drawn from numbers: one peak per value.
export function ridge(x, y, w, h, values, seed = 90) {
  const max = Math.max(1, ...values), step = w / values.length;
  const peaks = values.map((v, i) => [x + step * (i + 0.5), y - 7 - (v / max) * (h - 7)]);
  const line = [[x, y]];
  peaks.forEach((q, i) => {
    line.push(q);
    const next = peaks[i + 1];
    line.push(next ? [(q[0] + next[0]) / 2, Math.min(y - 1, Math.max(q[1], next[1]) + Math.abs(y - Math.max(q[1], next[1])) * 0.55)] : [x + w, y]);
  });
  const art = boil(seed, (p) => {
    p.fill([...line, [x + w, y], [x, y]]).path(line, { w: 1.7, step: 9, amp: 1 });
    peaks.forEach((q, i) => { const low = line[i * 2 + 2]; if (y - q[1] > 10) p.hatch([q, low, [low[0], y], [q[0] + step * 0.06, y]], { angle: 62, gap: 5, o: 0.5 }); });
    p.line(x - 10, y, x + w + 10, y, { w: 1.3 });
  });
  return { art, peaks };
}

export function torii(p, x, y, s = 1) {
  const q = (a, b) => [x + a * s, y + b * s];
  for (const k of [-1, 1]) {
    const post = [q(k * 47 - 6, -104), q(k * 47 + 6, -104), q(k * 54 + 7, 0), q(k * 54 - 7, 0)];
    p.fill(post).path([...post, post[0]], { w: 1.6 }).hatch(post, { gap: 5 });
  }
  const nuki = [q(-76, -88), q(76, -88), q(76, -76), q(-76, -76)], mid = [q(-5, -112), q(5, -112), q(5, -88), q(-5, -88)];
  for (const b of [mid, nuki]) p.fill(b).path([...b, b[0]], { w: 1.5 }).hatch(b, { gap: 5 });
  const top = spline([q(-98, -140), q(-50, -129), q(0, -126), q(50, -129), q(98, -140)]), low = spline([q(88, -118), q(50, -112), q(0, -110), q(-50, -112), q(-88, -118)]);
  p.fill([...top, ...low]).path([...top, ...low, top[0]], { w: 1.8, step: 999 }).hatch([...top, ...low], { gap: 5, o: 0.6 }).curve([q(-94, -131), q(0, -119), q(94, -131)], { w: 1.2, passes: 1 });
}

// ---------- dividers: a different little journey between every two sections ----------
const DW = 1200, DH = 64;
const lineBoil = (seed, pts, w = 1.5) => boil(seed, (p) => p.path(pts, { w, step: 22, smooth: true }));
export const DIVIDERS = {
  birds: () => `${boil(101, (p) => { p.curve([[60, 50], [300, 44], [520, 50], [760, 43], [1140, 49]], { w: 1.4 }); p.cloud(180, 47, 130, 24, { base: false }).cloud(820, 46, 170, 28, { base: false }); })}${flock("M-80 40C300 8 700 50 1290 6", 17, [[0, 0, 1], [-34, 12, 0.85], [-36, -13, 0.8], [-70, 20, 0.7], [-72, -20, 0.65]], 4)}`,
  boat: () => `${swell(1200, 44, 5, 24, 48, 111, { o: 0.45, foam: false, depth: 30 })}<g class="mo"><g><animateMotion path="M-60 44L1260 44" dur="38s" begin="-14s" repeatCount="indefinite"/><g transform="scale(.72)">${swing(0, 10, 5, 2.2, sailboat(112))}</g></g></g>${swell(1200, 56, 7, 18, 30, 113, { o: 0.75, foam: false, depth: 30 })}`,
  wind: () => `${boil(121, (p) => {
    for (const [x, y, l] of [[90, 24, 300], [470, 42, 330], [830, 20, 260]]) p.curve([[x, y], [x + l * 0.4, y - 5], [x + l * 0.75, y + 5], ...arc(x + l, y - 6, 11, 11, 100, -130, 6), ...arc(x + l + 1, y - 7, 6, 6, 190, 20, 4)], { w: 1.4, step: 5, amp: 0.4 }).curve([[x + 50, y + 11], [x + l * 0.5, y + 6], [x + l * 0.7, y + 12]], { w: 1, o: 0.5, passes: 1 });
  })}${leaves([["M-30 20C300 60 600 0 1240 40", 13, 0, 0.8], ["M-30 44C260 0 700 70 1240 14", 17, 6, 0.65], ["M-30 30C400 20 800 60 1240 30", 11, 8, 0.55], ["M-30 10C300 50 900 10 1240 50", 15, 12, 0.7]])}`,
  lanterns: () => {
    const rope = (x) => 8 + 9 * Math.sin((Math.PI * ((x - 60) % 180)) / 180);
    const pts = Array.from({ length: 73 }, (_, i) => [60 + i * 15, rope(60 + i * 15)]);
    return `${lineBoil(131, pts, 1.4)}${Array.from({ length: 12 }, (_, i) => { const x = 105 + i * 90; return `<g transform="translate(${x} ${n1(rope(x))})">${swing(0, 0, 6, 2.6, paperLantern(1, 132 + i), i * 0.5)}</g>`; }).join("")}`;
  },
  ripples: () => `${Array.from({ length: 9 }, (_, i) => {
    const x = 90 + i * 128, y = 36 + (i % 3) * 7 - 5, d = 3.6, b = -((i * 1.37) % d);
    const ring = (k) => `<ellipse cx="${x}" cy="${y}" rx="1" ry=".3" fill="none" stroke="${C.ink}" stroke-width="1.3" opacity="0"><animate attributeName="rx" values="1;${46 - k * 12}" dur="${d}s" begin="${n1(b + k * 0.5)}s" repeatCount="indefinite"/><animate attributeName="ry" values=".3;${10 - k * 2.6}" dur="${d}s" begin="${n1(b + k * 0.5)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;.75;0" keyTimes="0;.12;1" dur="${d}s" begin="${n1(b + k * 0.5)}s" repeatCount="indefinite"/></ellipse>`;
    return ring(0) + ring(1) + `<line x1="${x}" x2="${x}" y1="-22" y2="-8" stroke="${C.ink}" stroke-width="1.3" stroke-opacity=".7" stroke-linecap="round"><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 ${y + 8};0 ${y + 200}" keyTimes="0;.86;.995;1" dur="${d}s" begin="${n1(b)}s" repeatCount="indefinite"/></line>`;
  }).join("")}${boil(141, (p) => { for (let i = 0; i < 10; i++) { const x = 40 + i * 118; p.line(x, 56 - (i % 2) * 4, x + 60, 57 - (i % 2) * 4, { w: 1, o: 0.4, passes: 1 }); } })}`,
};
export const DIVIDER_SIZE = [DW, DH];
