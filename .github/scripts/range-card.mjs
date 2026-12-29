// "A year in pencil": the contribution graph as a sheet of swatches. A pencil works through the year and
// shades every day that has contributions, the busier the darker, above a field of pampas grass.
// Run: node .github/scripts/range-card.mjs <user> <out.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { boil, C, css, flock, fonts, heading, loop, sheet, still, svg } from "./sketch.mjs";
import { hills, pampas } from "./scenes.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Timing in seconds: a stroke per day, then the finished year stays up before it is rubbed out.
const PER_DAY = 0.16, LEAD = 1, HOLD = 9, RUB = 1.4;

export async function fetchGrid(user) {
  const html = await (await fetch(`https://github.com/users/${user}/contributions`, { headers: { "User-Agent": "range-card" } })).text();
  const cells = [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})" id="contribution-day-component-(\d+)-(\d+)" data-level="(\d)"/g)].map((m) => ({
    date: m[1], row: +m[2], col: +m[3], level: +m[4],
  }));
  if (!cells.length) throw new Error("Could not read the contribution graph");
  const total = Number(html.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)/)?.[1].replace(/,/g, "") ?? 0);
  return { cells, total };
}

const f = (n) => +n.toFixed(4);

// Shading per GitHub level: [stroke gap, width, opacity, cross-hatched].
const SHADE = [null, [5, 1.1, 0.55, false], [3.4, 1.2, 0.7, false], [2.8, 1.3, 0.75, true], [2, 1.5, 0.9, true]];

export async function renderRangeCard({ cells, total }) {
  const W = 1200, H = 480;
  const size = 17, gap = 4, step = size + gap;
  const cols = Math.max(...cells.map((c) => c.col)) + 1;
  const x0 = Math.round((W - (cols * step - gap)) / 2), y0 = 158;
  const at = (c) => [x0 + c.col * step, y0 + c.row * step];

  // Down one column and up the next, the way a hand would work across the sheet.
  const days = cells.filter((c) => c.level > 0).sort((a, b) => a.col - b.col || (a.col % 2 ? b.row - a.row : a.row - b.row));
  const N = days.length;
  const done = LEAD + N * PER_DAY, L = f(done + HOLD + RUB);

  // Four shades, each in three hands so neighbours never match.
  const defs = SHADE.map((s, lv) => !s ? "" : [0, 1, 2].map((v) => `<g id="s${lv}${v}">${still(lv * 10 + v + 1, (p) => {
    const q = [[1.5, 1.5], [size - 1, 1], [size - 1.5, size - 1], [1, size - 1.5]], o = { gap: s[0], w: s[1], o: s[2], loose: 1.5 };
    p.hatch(q, o);
    if (s[3]) p.hatch(q, { ...o, angle: 35, o: s[2] * 0.8 });
  })}</g>`).join("")).join("");
  const grid = still(901, (p) => { for (const c of cells) { const [x, y] = at(c); p.box(x, y, size, size, { w: 0.9, o: 0.32, over: 1, amp: 0.4 }); } });
  const shaded = days.map((c, i) => {
    const [x, y] = at(c), t = LEAD + i * PER_DAY;
    return `<use href="#s${c.level}${(c.col * 7 + c.row * 3) % 3}" x="${x}" y="${y}"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;${f(t / L)};${f((t + 0.12) / L)};${f((L - RUB) / L)};1" dur="${L}s" repeatCount="indefinite"/></use>`;
  }).join("");

  // The pencil rests beside the sheet, scribbles over each day, and goes back.
  const rest = `${W - 150} ${y0 + 232}`, pos = [[0, rest], [LEAD - 0.4, rest]];
  days.forEach((c, i) => { const [x, y] = at(c), t = LEAD + i * PER_DAY; pos.push([t, `${x + 3} ${y + size - 2}`], [t + PER_DAY * 0.6, `${x + size - 3} ${y + 3}`]); });
  pos.push([done + 0.8, rest], [L, rest]);
  const pencil = `<g class="mo"><g><animateTransform attributeName="transform" type="translate" values="${pos.map((q) => q[1]).join(";")}" keyTimes="${pos.map((q) => f(q[0] / L)).join(";")}" dur="${L}s" repeatCount="indefinite"/><g transform="rotate(-52)">${still(902, (p) => {
    const body = [[15, -6], [92, -6], [92, 6], [15, 6]], tip = [[0, 0], [15, -6], [15, 6]];
    p.fill(body).fill(tip).path([[15, -6], [92, -6], [92, 6], [15, 6]], { w: 1.6, amp: 0.4 }).path([[15, -6], [0, 0], [15, 6]], { w: 1.6, amp: 0.3 }).line(15, -2, 92, -2, { w: 1, passes: 1, amp: 0.3 }).line(15, 2.5, 92, 2.5, { w: 1, passes: 1, amp: 0.3 });
    p.path([[15, -6], [18, -3], [15, 0], [18, 3], [15, 6]], { w: 1.1, amp: 0.2, passes: 1 }).hatch([[0, 0], [6, -2.6], [6, 2.6]], { gap: 1.2, w: 1, o: 0.95, loose: 0 }).hatch([[78, -6], [92, -6], [92, 6], [78, 6]], { gap: 3, o: 0.6 });
  })}</g></g></g>`;

  const months = [];
  let last = -1;
  for (const c of cells.filter((c) => c.row === 0).sort((a, b) => a.col - b.col)) {
    const m = Number(c.date.slice(5, 7)) - 1;
    if (m !== last && c.col < cols - 2) { months.push({ col: c.col, label: MONTHS[m] }); last = m; }
  }
  const monthEls = months.filter((m, i) => i === 0 || m.col - months[i - 1].col >= 3)
    .map((m) => `<text class="b" x="${x0 + m.col * step}" y="${y0 - 10}" font-size="16" fill="${C.mid}">${m.label}</text>`).join("");

  const dark = days.filter((c) => c.level === 4).length;
  const stats = [[total.toLocaleString("en-US"), "contributions"], [String(N), "active days"], [String(dark), "busiest days"]];
  const statEls = stats.map(([v, k], i) => { const x = W - x0 - (2 - i) * 150; return `<text class="t" x="${x}" y="72" text-anchor="end" font-size="36" fill="${C.ink}">${v}</text><text class="b" x="${x}" y="98" text-anchor="end" font-size="17" fill="${C.mid}">${k}</text>`; }).join("");
  const sub = "Every active day gets shaded in, the busier the darker";

  return svg(W, H, {
    title: "A year in pencil",
    label: `A year in pencil: ${total} contributions in the last year, on ${N} active days. A pencil shades each day in, the busier the darker, above a field of pampas grass in the wind.`,
    style: (await fonts(["A year in pencil", ...stats.map((s) => s[0])].join(""), [sub, ...MONTHS, ...stats.map((s) => s[1])].join(""))) + css(),
    defs: `${defs}<clipPath id="field"><rect x="15" y="0" width="${W - 30}" height="${H - 15}"/></clipPath>`,
    body: `${sheet(W, H, { seed: 903 })}
<g clip-path="url(#field)">${loop(1200, 80, boil(904, (p) => p.cloud(140, 372, 150, 30).cloud(610, 356, 190, 32).cloud(980, 376, 130, 26)))}
${hills(W, 420, [[0, 40, 7, 0.4], [22, 26, 10, 0.55]], 905)}
${flock("M-60 350C260 310 620 400 1260 330", 21, [[0, 0, 0.75], [-26, 10, 0.6], [-30, -9, 0.6], [-54, 17, 0.5]], 7)}
${pampas(W, H - 14, 26)}</g>
${heading(x0, 72, "A year in pencil", sub)}${statEls}${monthEls}${grid}${shaded}${pencil}`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [user, out] = process.argv.slice(2);
  const grid = await fetchGrid(user);
  await mkdir(dirname(out), { recursive: true });
  const svg = await renderRangeCard(grid);
  await writeFile(out, svg);
  console.log(`year in pencil: ${grid.cells.filter((c) => c.level > 0).length} days shaded, ${(svg.length / 1024).toFixed(0)} KB`);
}
