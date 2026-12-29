// The trail card: contributions of the last 365 days as a climb up Mount Fuji, whose real trail is
// divided into ten stations. The flag stands where the year has got to so far.
// Run by the profile workflow: node .github/scripts/rank-card.mjs <user> <out.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { boil, C, css, drift, fonts, heading, sheet, spline, svg } from "./sketch.mjs";

// Contributions needed to reach each station.
const STATIONS = [0, 40, 100, 180, 300, 480, 700, 1000, 1300, 1900];
const ordinal = (n) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const stationName = (t) => (t === STATIONS.length - 1 ? "Summit" : `${ordinal(t + 1)} Station`);

export function rankFor(total) {
  let t = 0;
  while (t + 1 < STATIONS.length && total >= STATIONS[t + 1]) t++;
  const top = t === STATIONS.length - 1;
  return {
    t, name: stationName(t), top,
    pct: top ? 0 : (total - STATIONS[t]) / (STATIONS[t + 1] - STATIONS[t]),
    next: top ? null : stationName(t + 1),
    toNext: top ? 0 : STATIONS[t + 1] - total,
  };
}

export async function fetchTotal(user) {
  const html = await (await fetch(`https://github.com/users/${user}/contributions`, { headers: { "User-Agent": "rank-card" } })).text();
  const m = html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)\s+contributions?/);
  if (!m) throw new Error("Could not find the contribution total");
  return Number(m[1].replace(/,/g, ""));
}

export async function renderRankCard(total) {
  const W = 400, H = 260;
  const r = rankFor(total);
  const count = `${total.toLocaleString("en-US")} contributions`;
  const next = r.next ? `${r.toNext} more to` : "At the top";
  const goal = r.next ? `the ${r.next}` : "";

  const base = 236, peak = [286, 74];
  const L = spline([[128, base], [190, 192], [240, 128], [272, 78]], 8), R = spline([[302, 79], [330, 120], [366, 176], [410, 214]], 8);
  // The trail zigzags from the foot to the summit, one bend per station.
  const trail = STATIONS.map((_, i) => { const k = i / (STATIONS.length - 1), half = 64 * (1 - k) + 3; return [288 + (i % 2 ? 1 : -1) * half * (i ? 0.62 : 0.9), base - 16 - k * (base - 16 - peak[1] - 3)]; });
  const [ax, ay] = trail[r.t], [bx, by] = trail[Math.min(r.t + 1, trail.length - 1)];
  const at = [ax + (bx - ax) * r.pct, ay + (by - ay) * r.pct];
  const climbed = [...trail.slice(0, r.t + 1), at];
  const len = climbed.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - climbed[i][0], q[1] - climbed[i][1]), 0);

  const mountain = boil(801, (p) => {
    p.fill([...L, [280, 76], [290, 80], ...R, [410, base], [128, base]]).path(L, { w: 1.7, step: 999 }).path(R, { w: 1.7, step: 999 }).path([[272, 78], [279, 75], [287, 80], [295, 76], [302, 79]], { w: 1.5 });
    p.path([[250, 112], [262, 120], [268, 110], [279, 125], [288, 112], [297, 126], [306, 112], [317, 120], [325, 113]], { w: 1.2, o: 0.6 });
    for (let i = 0; i < 9; i++) { const q = R[6 + i * 2] ?? R[R.length - 1]; p.line(q[0] - 4, q[1] + 6, q[0] - 22, q[1] + 34 + i * 2, { w: 0.9, o: 0.35, passes: 1 }); }
    p.path(trail, { w: 1, o: 0.4, passes: 1 });
    trail.forEach((q, i) => { if (i <= r.t) p.oval(q[0], q[1], 2.6, 2.6, { w: 1.8, passes: 1 }); else p.oval(q[0], q[1], 1.8, 1.8, { w: 1, o: 0.6, passes: 1 }); });
  });
  const d = `M${climbed.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L")}`;
  const path = `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${len.toFixed(0)} ${len.toFixed(0)}"><animate attributeName="stroke-dashoffset" values="${len.toFixed(0)};0;0" keyTimes="0;.35;1" dur="12s" repeatCount="indefinite"/></path>`;
  const flag = [0, 1].map((f) => `<g class="f${f}"><path d="M0 0V-26${f ? "M0 -26Q7 -30 12 -25T22 -24V-12Q17 -9 12 -13T0 -13" : "M0 -26Q6 -21 12 -26T22 -27V-14Q16 -18 12 -13T0 -13"}" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></g>`).join("");
  return svg(W, H, {
    title: r.name,
    label: `${r.name} of ten on the Mount Fuji trail: ${total} contributions in the last 365 days. ${next} ${goal}.`,
    style: (await fonts(`The climb${r.name}`, `Last 365 days${count}${next}${goal}`)) + css(),
    body: `${sheet(W, H, { inset: 9, seed: 802 })}
${drift(18, 12, boil(803, (p) => p.cloud(236, 60, 60, 16, { base: false }).cloud(340, 92, 50, 14, { base: false })))}
${mountain}${path}
<g transform="translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})">${flag}</g>
${drift(-14, 9, boil(804, (p) => p.cloud(150, base + 4, 90, 20, { base: false }).cloud(300, base + 6, 110, 24, { base: false })))}
<rect x="0" y="${base + 6}" width="${W}" height="${H - base - 15}" fill="${C.paper}"/>${boil(802, (p) => p.box(9, 9, W - 18, H - 18, { w: 1.4, o: 0.6, over: 8, passes: 2 }))}
${heading(26, 44, "The climb", "", 24)}
<text class="t" x="26" y="106" font-size="30" fill="${C.ink}">${r.name}</text>
<text class="b" x="26" y="132" font-size="16" fill="${C.ink}">${count}</text>
<text class="b" x="26" y="153" font-size="14" fill="${C.mid}">Last 365 days</text>
<text class="b" x="26" y="188" font-size="14" fill="${C.ink}">${next}</text><text class="b" x="26" y="206" font-size="14" fill="${C.ink}">${goal}</text>`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [user, out] = process.argv.slice(2);
  const total = await fetchTotal(user);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, await renderRankCard(total));
  console.log(`${total} contributions -> ${rankFor(total).name}`);
}
