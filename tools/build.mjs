// Generates the static animated SVGs for the GitHub profile README (pencil-sketch landscapes): hero,
// buttons, skills, tech stack, field notes, achievements, dividers and footer. The live cards (year in
// pencil, activity, trail, views, Spotify) are drawn hourly by .github/scripts in the workflow.
// The hero is cut from one drawing: see tools/sketch/slice.py.
// Usage: node tools/build.mjs           -> writes assets/*.svg
//        node tools/build.mjs --preview -> also writes preview/index.html (every image inlined)
// Set PROFILE_USER to your GitHub username when you fork this.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { arc, boil, C, css, drift, esc, flock, fonts, heading, leaves, loop, sheet, still, svg, swing } from "../.github/scripts/sketch.mjs";
import { bamboo, DIVIDERS, DIVIDER_SIZE, lanternNight, mill, noren, paperLantern, sailboat, sea, stall, swell, torii, viaduct } from "../.github/scripts/scenes.mjs";
import { fetchTotal, renderRankCard } from "../.github/scripts/rank-card.mjs";
import { fetchStats, renderCareerCard } from "../.github/scripts/career-card.mjs";
import { fetchGrid, renderRangeCard } from "../.github/scripts/range-card.mjs";
import { fetchViews, renderViewsCard } from "../.github/scripts/views-card.mjs";
import { renderSpotifyCard } from "../.github/scripts/spotify-card.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "assets");
const USER = process.env.PROFILE_USER || "HanzzzBD";

// ---------- helpers ----------
// Logos as single ink shapes. v13 of simple-icons dropped the Microsoft ones, so those come from v11.
const SLUGS = {
  ts: "typescript", js: "javascript", cs: "csharp", tailwind: "tailwindcss", gsap: "greensock", html: "html5", css: "css3",
  nodejs: "nodedotjs", postgres: "postgresql", vscode: "visualstudiocode",
};
const iconCache = new Map();
async function icon(id, x, y, size, color = C.ink) {
  if (!iconCache.has(id)) {
    const slug = SLUGS[id] ?? id, v = ["cs", "vscode"].includes(id) ? "11.15.0" : "13.21.0";
    const logo = await (await fetch(`https://cdn.jsdelivr.net/npm/simple-icons@${v}/icons/${slug}.svg`)).text();
    const path = logo.match(/<path d="([^"]+)"/)?.[1];
    if (!path) throw new Error(`simple-icons has no "${slug}"`);
    iconCache.set(id, path);
  }
  return `<path d="${iconCache.get(id)}" fill="${color}" transform="translate(${x} ${y}) scale(${(size / 24).toFixed(3)})"/>`;
}

function wrap(text, max) {
  const out = [];
  let cur = "";
  for (const w of text.split(" ")) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- hero: the reference drawing, taken apart and set in motion ----------
async function hero() {
  const W = 1200, ART = 480, H = 556;
  const S = W / 2172, BASE = ART - 724 * S; // drawing pixels -> card; the ground sits on the caption strip
  const name = "Hadrian Rangga Ardiantara";
  const roles = ["Builds backend systems", "Ships web & mobile apps", "Deploys with Docker & Nginx", "Explores AI / ML"];
  const info = [["Role", "Backend Engineer"], ["Squad", "SMKN 4 Bandung"], ["Server", "Bandung, Indonesia"]];

  const box = JSON.parse(await readFile(join(ROOT, "tools", "sketch", "layers.json"), "utf8"));
  const f1 = (n) => +n.toFixed(1);
  const layer = async (id, dy = BASE) => {
    const [x, y, w, h] = box[id];
    const frames = await Promise.all([0, 1, 2].map(async (f) => {
      const b64 = (await readFile(join(ROOT, "tools", "sketch", `${id}-${f}.webp`))).toString("base64");
      return `<image class="k${f}" href="data:image/webp;base64,${b64}" x="${f1(x * S)}" y="${f1(y * S + dy)}" width="${f1(w * S)}" height="${f1(h * S)}"/>`;
    }));
    return frames.join("");
  };
  // Paper behind a cut-out, so clouds and birds pass behind it. Points are in drawing pixels.
  const back = (pts) => `<path d="M${pts.map(([x, y]) => `${f1(x * S)} ${f1(y * S + BASE)}`).join("L")}Z" fill="${C.paper}"/>`;

  const mx = 1119 * S, my = 227 * S, mr = 97 * S;
  const moon = `<g class="mo"><g><animateMotion path="M${f1(858 * S)} ${f1(335 * S)}C${f1(850 * S)} ${f1(250 * S)} ${f1(1500 * S)} ${f1(-20 * S)} ${f1(1620 * S)} ${f1(24 * S)}C${f1(1690 * S)} ${f1(110 * S)} ${f1(1080 * S)} ${f1(350 * S)} ${f1(858 * S)} ${f1(335 * S)}" dur="16s" repeatCount="indefinite"/>${still(61, (p) => p.fill(arc(0, 0, 6, 6)).oval(0, 0, 6, 6, { w: 1.5, amp: 0.3 }).hatch(arc(0, 0, 6, 6), { gap: 2.6, loose: 0 }))}</g></g>
  <circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(mr)}" fill="${C.paper}"/>${await layer("moon", 0)}
  ${boil(62, (p) => p.oval(mx, my, mr, mr, { w: 1.7 }).oval(mx, my, mr - 2, mr - 2, { w: 1, o: 0.5, passes: 1 }))}`;

  const stars = [[423, 139, 13], [507, 62, 6], [300, 92, 7], [855, 151, 10], [968, 58, 8], [930, 198, 6], [345, 196, 5], [980, 118, 5], [720, 34, 5]]
    .map(([x, y, r], i) => `<g class="tw" style="animation-delay:${-i * 0.7}s;animation-duration:${3 + (i % 4)}s">${still(70 + i, (p) => p.star(x, y, r))}</g>`).join("");
  // My photo as a pencil print, taped to the sheet by its top edge so it stirs in the wind.
  const px = 1024, py = 22, pw = 120, ph = 156;
  const print = swing(px + pw / 2, py, 1.4, 4.2, `<rect x="${px - 8}" y="${py - 6}" width="${pw + 16}" height="${ph + 20}" fill="${C.paper}"/>
<image href="data:image/webp;base64,${(await readFile(join(ROOT, "tools", "sketch", "portrait.webp"))).toString("base64")}" x="${px}" y="${py + 2}" width="${pw}" height="${ph}"/>
${boil(81, (p) => p.box(px - 8, py - 6, pw + 16, ph + 20, { w: 1.5, over: 3, passes: 2 }).box(px, py + 2, pw, ph, { w: 1, o: 0.6, over: 1 }))}${still(84, (p) => { const q = [[px + 38, py - 13], [px + 84, py - 15], [px + 85, py + 2], [px + 39, py + 4]]; p.fill(q, C.shade).path([...q, q[0]], { w: 1, o: 0.6, passes: 1 }).hatch(q, { gap: 6, o: 0.3 }); })}`);
  const falling = `<g class="mo"><g opacity="0"><animate attributeName="opacity" values="0;.8;0;0" keyTimes="0;.03;.1;1" dur="11s" begin="3s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;-235 93;-235 93" keyTimes="0;.1;1" dur="11s" begin="3s" repeatCount="indefinite"/><path d="M1016 134L1092 104" stroke="${C.ink}" stroke-width="1.4" stroke-linecap="round"/></g></g>`;
  const farClouds = loop(1400, 120, boil(82, (p) => { p.cloud(80, 398, 190, 40, { o: 0.4 }).cloud(520, 386, 240, 40, { o: 0.4 }).cloud(990, 402, 200, 42, { o: 0.4 }); }));

  // The name is lettered: outlined, then shaded with the same slanted hatching as the leaves.
  const letters = [0, 1, 2].map((f) => `<text class="t k${f}" x="${600 + [0, 0.7, -0.6][f]}" y="${262 + [0, -0.5, 0.6][f]}" text-anchor="middle" font-size="66" fill="url(#h${f})" stroke="${C.ink}" stroke-width="1.4" stroke-linejoin="round">${name}</text>`).join("");
  const halo = `<text class="t" x="600" y="262" text-anchor="middle" font-size="66" fill="${C.paper}" stroke="${C.paper}" stroke-width="16" stroke-linejoin="round">${name}</text>`;
  const defs = [0, 1, 2].map((f) => `<pattern id="h${f}" width="5" height="40" patternUnits="userSpaceOnUse" patternTransform="translate(${f * 1.6} 0) rotate(${35 + f * 0.8})"><rect width="5" height="40" fill="${C.paper}"/><path d="M2 0Q${2.8 - f * 0.6} 20 2 40" fill="none" stroke="${C.ink}" stroke-width="1.9" stroke-opacity=".78"/></pattern>`).join("");
  const roleEls = roles.map((t, i) => `<text class="b role r${i}" x="600" y="314" text-anchor="middle" font-size="25" fill="${C.ink}" stroke="${C.paper}" stroke-width="7" paint-order="stroke" style="animation-delay:${i * 3}s">${esc(t)}</text>`).join("");
  const infoEls = info.map(([k, v], i) => { const x = 212 + i * 388; return `<text class="b" x="${x}" y="526" text-anchor="middle" font-size="22" fill="${C.ink}"><tspan fill="${C.mid}" font-size="18">${k}  </tspan>${esc(v)}</text>`; }).join("");

  return svg(W, H, {
    title: "Hadrian Rangga Ardiantara",
    label: "Pencil sketch of a Japanese landscape in motion: a pine branch, a planet, Mount Fuji above the clouds, a torii gate and a portrait print taped to the sheet. Hadrian Rangga Ardiantara, backend engineer, SMKN 4 Bandung, Bandung, Indonesia",
    style: (await fonts(name, [...roles, ...info.flat(), " "].join(""))) + css(`.role{opacity:0;animation:role 12s infinite}
@keyframes role{0%{opacity:0}4%,22%{opacity:1}25%,100%{opacity:0}}
.wipe{visibility:hidden;animation:wipe 2.6s cubic-bezier(.5,0,.2,1)}
@keyframes wipe{from{visibility:visible;transform:none}to{visibility:visible;transform:translateX(1500px)}}
@media (prefers-reduced-motion:reduce){.r0{opacity:1}}`),
    defs: `${defs}<linearGradient id="soft" x1="0" x2="1"><stop offset="0" stop-color="${C.paper}" stop-opacity="0"/><stop offset=".16" stop-color="${C.paper}"/></linearGradient><clipPath id="art"><rect width="${W}" height="${ART}"/></clipPath>`,
    body: `<rect width="${W}" height="${H}" fill="${C.paper}"/>
<g clip-path="url(#art)">
${stars}${moon}${falling}
${farClouds}
${flock("M-60 330C200 420 420 350 640 362S980 300 1290 120", 26, [[0, 0, 0.9], [-30, 12, 0.75], [-34, -12, 0.7], [-62, 22, 0.6], [-66, -20, 0.55]], 9)}
${back([[844, 668], [1110, 592], [1245, 536], [1300, 540], [1411, 478], [1530, 532], [1672, 574], [1500, 640], [1200, 690]])}${await layer("mountain")}
${drift(16, 11, await layer("cloudsL"), -2)}
${drift(12, 13, await layer("cloudsR"), 2)}
${back([[0, 352], [120, 420], [200, 452], [322, 482], [308, 530], [186, 505], [184, 724], [166, 724], [166, 500], [0, 462]])}${await layer("roof")}
${swing(f1(233 * S), f1(518 * S + BASE), 5, 2.7, await layer("lantern"))}
${back([[1754, 497], [2000, 470], [2172, 410], [2172, 470], [2150, 480], [2150, 548], [2100, 556], [2104, 724], [2068, 724], [2064, 566], [1858, 594], [1856, 724], [1820, 724], [1826, 598], [1785, 600], [1785, 578], [1828, 570], [1828, 535], [1775, 528]])}${await layer("bush")}${await layer("torii")}
${swing(0, 186, 0.7, 5, await layer("tree", 0))}
${leaves([["M250 120C330 220 240 290 420 350S640 400 760 500", 15, 2, 1], ["M330 90C460 150 420 240 620 300S900 380 980 500", 19, 9, 0.8], ["M150 130C210 230 120 280 210 360S260 440 330 500", 12, 5, 0.75], ["M-30 60C260 180 520 60 800 170S1100 200 1240 330", 22, 4, 0.9], ["M400 60C560 110 700 100 860 220S1010 340 1240 380", 24, 17, 0.7]])}
</g>
${print}
${halo}${letters}${roleEls}
${boil(83, (p) => { p.line(-5, ART, W + 5, ART, { w: 1.7 }).line(406, ART + 16, 406, H - 16, { w: 1.2 }).line(794, ART + 16, 794, H - 16, { w: 1.2 }); })}
${infoEls}
<rect class="wipe" x="-240" y="0" width="1500" height="${H}" fill="url(#soft)"/>`,
  });
}

// ---------- skills: four views ----------
const SKILLS = [
  { name: "Clean Types", icon: "ts", scene: bamboo, desc: "Types every line so bugs fall before the release.", tags: "TypeScript, JavaScript, Python" },
  { name: "Frontline UI", icon: "react", scene: sea, desc: "Fast, responsive and animated interfaces.", tags: "React, Vite, Tailwind CSS, GSAP" },
  { name: "Backend Core", icon: "nodejs", scene: mill, desc: "REST APIs, auth, RBAC, queues and workers on call.", tags: "Node.js, Express, Laravel, BullMQ" },
  { name: "Deploy Strike", icon: "docker", scene: lanternNight, desc: "Ships the whole stack to a VPS in one push.", tags: "Docker, Nginx, Linux, GitHub Actions" },
];

async function skills() {
  const W = 1200, H = 520, cw = 258, ph = 176, gap = 24, x0 = 48, top = 138;
  const cards = await Promise.all(SKILLS.map(async (a, i) => {
    const x = x0 + i * (cw + gap), y = top;
    return `<g class="up" style="animation-delay:${(0.1 + i * 0.12).toFixed(2)}s">
<g transform="translate(${x} ${y})"><g clip-path="url(#view)">${a.scene(cw, ph)}</g></g>
${boil(200 + i, (p) => p.box(x, y, cw, ph, { w: 1.6, passes: 2, over: 6 }))}
${await icon(a.icon, x, y + ph + 26, 26)}
<text class="t" x="${x + 38}" y="${y + ph + 50}" font-size="28" fill="${C.ink}">${esc(a.name)}</text>
${wrap(a.desc, 27).map((l, j) => `<text class="b" x="${x}" y="${y + ph + 86 + j * 25}" font-size="19" fill="${C.ink}">${esc(l)}</text>`).join("")}
${wrap(a.tags, 28).map((l, j) => `<text class="b" x="${x}" y="${y + ph + 144 + j * 23}" font-size="17" fill="${C.mid}">${esc(l)}</text>`).join("")}
</g>`;
  }));
  return svg(W, H, {
    title: "Skills",
    label: `Skills. ${SKILLS.map((a) => `${a.name}: ${a.tags}`).join(". ")}.`,
    style: (await fonts(["Skills", ...SKILLS.map((a) => a.name)].join(""), ["What I work with, in four views", ...SKILLS.map((a) => a.desc + a.tags)].join(""))) + css("@keyframes turn{to{transform:rotate(-360deg)}}"),
    defs: `<clipPath id="view"><rect width="${cw}" height="${ph}"/></clipPath>`,
    body: `${sheet(W, H, { seed: 201 })}${heading(48, 72, "Skills", "What I work with, in four views")}${cards.join("")}`,
  });
}

// ---------- tech stack: a market street, one stall per category ----------
const SHOP = [
  { cat: "Languages", items: [["ts", "TypeScript"], ["js", "JavaScript"], ["python", "Python"], ["php", "PHP"], ["cs", "C#"]] },
  { cat: "Frontend", items: [["react", "React"], ["tailwind", "Tailwind"], ["vite", "Vite"], ["gsap", "GSAP"], ["html", "HTML"], ["css", "CSS"]] },
  { cat: "Backend & Data", items: [["nodejs", "Node.js"], ["express", "Express"], ["laravel", "Laravel"], ["postgres", "PostgreSQL"], ["mysql", "MySQL"], ["redis", "Redis"]] },
  { cat: "Mobile & Game", items: [["expo", "Expo"], ["androidstudio", "Android"], ["unity", "Unity"], ["blender", "Blender"]] },
  { cat: "DevOps & Tools", items: [["docker", "Docker"], ["nginx", "Nginx"], ["linux", "Linux"], ["githubactions", "Actions"], ["git", "Git"], ["vscode", "VS Code"]] },
];

async function shop() {
  const W = 1200, H = 640, colW = 196, gap = 31, x0 = 48, sy = 138, listY = 296, rowH = 50;
  const spots = [];
  const cols = await Promise.all(SHOP.map(async (c, ci) => {
    const x = x0 + ci * (colW + gap);
    const rows = await Promise.all(c.items.map(async ([id, name], ri) => {
      const y = listY + ri * rowH;
      spots.push([ci, ri, x + 88, y + 21]);
      return `${await icon(id, x + 8, y + 8, 26)}<text class="b" x="${x + 48}" y="${y + 28}" font-size="21" fill="${C.ink}">${esc(name)}</text>`;
    }));
    const shelves = boil(320 + ci, (p) => { for (let r = 0; r < c.items.length; r++) p.line(x + 2, listY + r * rowH + 43, x + colW - 2, listY + r * rowH + 43, { w: 1.1, o: 0.45, passes: 1 }); });
    return `${stall(x, sy, colW, 300 + ci)}${noren(x + 6, sy + 56, colW - 12, 62, 310 + ci * 5)}
<text class="t" x="${x + colW / 2}" y="${sy + 82}" text-anchor="middle" font-size="22" fill="${C.ink}">${esc(c.cat)}</text>
${shelves}${rows.join("")}`;
  }));
  const lamps = SHOP.slice(1).map((_, i) => { const x = x0 + (i + 1) * (colW + gap) - gap / 2; return `<g transform="translate(${x} ${sy + 48})">${swing(0, 0, 5, 2.8, paperLantern(1.05, 330 + i), i * 0.9)}</g>`; }).join("");
  spots.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const step = 1.1;
  return svg(W, H, {
    title: "Tech stack",
    label: `Tech stack, drawn as a market street with one stall per category. ${SHOP.map((c) => `${c.cat}: ${c.items.map((i) => i[1]).join(", ")}`).join(". ")}.`,
    style: (await fonts(["Tech stack", ...SHOP.map((c) => c.cat)].join(""), ["One stall per category", ...SHOP.flatMap((c) => c.items.map((i) => i[1]))].join(""))) + css(`.flap{animation:flap 3.4s ease-in-out infinite}
@keyframes flap{0%,100%{transform:skewX(-2deg)}50%{transform:skewX(3deg) scaleY(.97)}}`),
    body: `${sheet(W, H, { seed: 301 })}${heading(48, 72, "Tech stack", "One stall per category")}
${flock("M560 110C760 40 960 130 1260 40", 15, [[0, 0, 0.8], [-26, 10, 0.65], [-30, -9, 0.6]], 5)}
${boil(302, (p) => p.cloud(640, 104, 170, 34).cloud(900, 88, 220, 40))}
${cols.join("")}${lamps}
<g class="mo"><g><animateTransform attributeName="transform" type="translate" values="${spots.map((s) => `${s[2]} ${s[3]}`).join(";")}" dur="${(spots.length * step).toFixed(1)}s" repeatCount="indefinite" calcMode="discrete"/>${boil(303, (p) => p.oval(0, 0, 96, 22, { w: 1.7 }))}</g></g>`,
  });
}

// ---------- field notes: what is going on, and the bugs crossed out along the way ----------
async function killfeed() {
  const W = 1200, H = 470, SCENE = 170;
  const report = [
    ["Current mission", "Building web, backend and mobile apps"],
    ["Training", "AI / ML, DevOps, system architecture"],
    ["Motto", "Learn hard now, relax later."],
  ];
  const kills = [["nodejs", "N+1 queries", 128], ["laravel", "Spaghetti controllers", 218], ["docker", "Works on my machine", 224], ["ts", "Undefined is not a function", 280]];
  const left = report.map(([k, v], i) => `<g class="up" style="animation-delay:${(0.2 + i * 0.15).toFixed(2)}s"><text class="b" x="48" y="${132 + i * 58}" font-size="17" fill="${C.mid}">${k}</text><text class="b" x="48" y="${158 + i * 58}" font-size="23" fill="${C.ink}">${esc(v)}</text></g>`).join("");
  const kx = 660, L = 12;
  const feed = await Promise.all(kills.map(async ([id, bug, w], i) => {
    const y = 128 + i * 42, t0 = (1 + i * 1.1) / L;
    // Each bug is struck out by one quick zigzag of the pencil, then the page turns and it starts over.
    const strike = still(400 + i, (p) => p.curve([[kx + 34, y - 4], [kx + 44 + w, y - 11], [kx + 40, y - 1], [kx + 52 + w, y - 7]], { w: 1.6, passes: 1, o: 0.8 })).replace("<path ", `<path pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" `)
      .replace("/>", `><animate attributeName="stroke-dashoffset" values="1;1;0;0;1" keyTimes="0;${t0.toFixed(3)};${(t0 + 0.05).toFixed(3)};.95;1" dur="${L}s" repeatCount="indefinite"/></path>`);
    return `${await icon(id, kx, y - 20, 24)}<text class="b" x="${kx + 40}" y="${y}" font-size="22" fill="${C.ink}">${esc(bug)}</text>${strike}`;
  }));
  return svg(W, H, {
    title: "Field notes",
    label: "Field notes. Current mission: building web, backend and mobile apps. Training: AI and ML, DevOps, system architecture. Motto: learn hard now, relax later. Bugs crossed out: N+1 queries, spaghetti controllers, works on my machine, undefined is not a function. Below, a train crosses a viaduct above the clouds.",
    style: (await fonts("Field notesBugs crossed out", [...report.flat(), ...kills.map((k) => k[1])].join(""))) + css(),
    defs: `<clipPath id="view"><rect x="15" width="${W - 30}" height="${SCENE - 15}"/></clipPath>`,
    body: `${sheet(W, H, { seed: 401 })}${heading(48, 72, "Field notes")}${heading(kx, 72, "Bugs crossed out", "", 30)}
${left}${feed.join("")}
<g transform="translate(0 ${H - SCENE})"><g clip-path="url(#view)">${viaduct(W, SCENE - 8)}</g></g>`,
  });
}

// ---------- achievements: the same size as the trail card ----------
const ACHIEVEMENTS = [
  { place: 2, event: "SATUCREANOVA 2026", detail: "Web development, Nawasena" },
  { place: 3, event: "TECHNOVA 2026", detail: "Web development, Web Transparansi MBG" },
  { place: 3, event: "INOVENTURE 2025", detail: "Web development, school website" },
];

async function achievements() {
  const W = 400, H = 260;
  const ord = (n) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
  const rows = ACHIEVEMENTS.map((a, i) => {
    const y = 92 + i * 60, cx = 48;
    // A rosette per result; its ribbons hang and swing.
    const tails = boil(520 + i, (p) => { for (const k of [-1, 1]) { const q = [[k * 3, 8], [k * 11, 8], [k * 15, 34], [k * 9, 29], [k * 4, 34]]; p.fill(q).path([...q, q[0]], { w: 1.2, amp: 0.4, passes: 1 }).hatch(q, { gap: 3, o: 0.6, loose: 1 }); } });
    const face = boil(530 + i, (p) => {
      const petals = Array.from({ length: 33 }, (_, k) => { const t = (k * Math.PI) / 16, r = k % 2 ? 17.5 : 21; return [r * Math.cos(t), r * Math.sin(t)]; });
      p.fill(petals).path(petals, { step: 999, w: 1.4, amp: 0.4 }).oval(0, 0, 14, 14, { w: 1.1, passes: 1 });
    });
    return `<g class="up" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s">
<g transform="translate(${cx} ${y})">${swing(0, 0, 5, 2.4, tails, i * 0.8)}${face}<text class="t" x="0" y="5" text-anchor="middle" font-size="13" fill="${C.ink}">${ord(a.place)}</text></g>
<text class="t" x="86" y="${y}" font-size="19" fill="${C.ink}">${esc(a.event)}</text>
<text class="b" x="86" y="${y + 20}" font-size="14" fill="${C.mid}">${esc(a.detail)}</text>
</g>`;
  }).join("");
  return svg(W, H, {
    title: "Achievements",
    label: `Achievements: ${ACHIEVEMENTS.map((a) => `${ord(a.place)} place at ${a.event}, ${a.detail}`).join("; ")}`,
    style: (await fonts(["Achievements", ...ACHIEVEMENTS.map((a) => a.event + ord(a.place))].join(""), ACHIEVEMENTS.map((a) => a.detail).join(""))) + css(),
    body: `${sheet(W, H, { inset: 9, seed: 501 })}${heading(26, 44, "Achievements", "", 24)}
${flock("M210 60C270 20 330 50 430 14", 9, [[0, 0, 0.6], [-18, 8, 0.5], [-20, -7, 0.45]])}${rows}`,
  });
}

// ---------- dividers ----------
function divider(name) {
  const [W, H] = DIVIDER_SIZE;
  // Dividers sit straight on the page, so they bring their own strip of paper for GitHub's dark theme.
  return svg(W, H, { title: "", label: "", style: css(), body: `<rect width="${W}" height="${H}" fill="${C.paper}"/>${DIVIDERS[name]()}` });
}

// ---------- footer: the gate at low tide ----------
async function footer() {
  const W = 1200, H = 360, sea0 = 236;
  const big = "Thank you", small = "Thanks for stopping by. See you on the next page.";
  const gx = 900, r = 84;
  const sun = boil(601, (p) => { p.oval(gx, sea0 - 74, r, r, { w: 1.7 }); p.hatch(arc(gx, sea0 - 74, r - 3, r - 3), { gap: 9, o: 0.32, angle: -30 }); });
  const gate = boil(602, (p) => torii(p, gx, sea0 + 26, 1.25));
  const glint = Array.from({ length: 7 }, (_, i) => { const y = sea0 + 42 + i * 9, w = 118 - i * 7 - (i % 2) * 24; return `<g class="dr" style="--x:${i % 2 ? 12 : -12}px;animation-duration:${2.4 + (i % 3) * 0.5}s">${still(610 + i, (p) => p.line(gx - w, y, gx - w * 0.15, y, { w: 1.5, o: 0.6, passes: 1 }).line(gx + w * 0.05, y + 2, gx + w, y + 1, { w: 1.5, o: 0.6, passes: 1 }))}</g>`; }).join("");
  return svg(W, H, {
    title: "Thank you",
    label: `${big}. ${small} A torii gate stands in the sea in front of a low sun.`,
    style: (await fonts(big, small)) + css(),
    body: `<rect width="${W}" height="${H}" fill="${C.paper}"/>
${loop(1200, 90, boil(603, (p) => { p.cloud(60, 206, 200, 34).cloud(500, 194, 170, 30).cloud(960, 208, 170, 30); }))}
${sun}${boil(604, (p) => { p.curve([[-5, sea0 - 6], [110, sea0 - 46], [190, sea0 - 30], [300, sea0 - 62], [430, sea0 - 16], [560, sea0 - 3]], { w: 1.4, o: 0.6 }).line(-5, sea0, W + 5, sea0, { w: 1.5 }); })}
${flock("M1260 150C1000 40 760 150 520 60S180 90 -80 30", 24, [[0, 0, 0.9], [30, 12, 0.7], [34, -11, 0.7], [62, 20, 0.6]], 6)}
${swell(1200, sea0 + 14, 5, 22, 40, 605, { o: 0.45, foam: false })}
${gate}
${swell(1200, sea0 + 34, 7, 15, 26, 606, { o: 0.6, foam: false })}
<g class="mo"><g><animateMotion path="M-60 ${sea0 + 44}L1260 ${sea0 + 44}" dur="80s" begin="-22s" repeatCount="indefinite"/>${swing(0, 12, 4, 2.6, sailboat(607))}</g></g>
${swell(1200, sea0 + 62, 11, 11, 17, 608, { o: 0.85 })}
${glint}
<text class="t" x="64" y="104" font-size="66" fill="${C.ink}" stroke="${C.paper}" stroke-width="12" paint-order="stroke" stroke-linejoin="round">${big}</text>
<text class="b" x="66" y="146" font-size="23" fill="${C.ink}" stroke="${C.paper}" stroke-width="8" paint-order="stroke">${esc(small)}</text>
${boil(609, (p) => p.box(14, 14, W - 28, H - 28, { w: 1.4, o: 0.6, over: 8, passes: 2 }))}`,
  });
}

// ---------- buttons ----------
async function button(name, slug, seed) {
  const W = 240, H = 60;
  return svg(W, H, {
    title: name, label: name,
    style: (await fonts("", name)) + css(".nudge{animation:nudge 1.6s ease-in-out infinite}@keyframes nudge{50%{transform:translateX(5px)}}"),
    body: `<rect width="${W}" height="${H}" fill="${C.paper}"/>
${boil(seed, (p) => p.box(6, 6, W - 12, H - 12, { w: 1.6, over: 4, passes: 2 }).hatch([[8, 8], [54, 8], [54, H - 8], [8, H - 8]], { gap: 5, o: 0.35 }).line(55, 6, 55, H - 6, { w: 1.3 }))}
<circle cx="31" cy="30" r="17" fill="${C.paper}"/>${await icon(slug, 20, 19, 22)}
<text class="b" x="70" y="38" font-size="23" fill="${C.ink}">${name}</text>
<g class="nudge">${boil(seed + 1, (p) => p.line(194, 30, 218, 30, { w: 1.7 }).path([[210, 22], [219, 30], [210, 38]], { w: 1.7 }))}</g>`,
  });
}

const dataUri = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;

// ---------- main ----------
await mkdir(OUT, { recursive: true });
const built = {
  hero: await hero(),
  skills: await skills(),
  shop: await shop(),
  killfeed: await killfeed(),
  achievements: await achievements(),
  footer: await footer(),
  linkedin: await button("LinkedIn", "linkedin", 701),
  portfolio: await button("Portfolio", "vercel", 711),
  instagram: await button("Instagram", "instagram", 731),
};
for (const name of Object.keys(DIVIDERS)) built[`divider-${name}`] = divider(name);
for (const [name, s] of Object.entries(built)) {
  await writeFile(join(OUT, `${name}.svg`), s);
  console.log(`${name}.svg  ${(s.length / 1024).toFixed(1)} KB`);
}

if (process.argv.includes("--preview")) {
  const tpl = await readFile(join(ROOT, "tools", "preview.template.html"), "utf8");
  const map = Object.fromEntries(Object.entries(built).map(([k, v]) => [k, dataUri(v)]));
  const last365 = await fetchTotal(USER);
  map.rank = dataUri(await renderRankCard(last365));
  // The workflow uses its GITHUB_TOKEN; locally the preview borrows the gh CLI login.
  const token = process.env.GITHUB_TOKEN || execSync("gh auth token").toString().trim();
  map.career = dataUri(await renderCareerCard(await fetchStats(USER, token), last365));
  map.range = dataUri(await renderRangeCard(await fetchGrid(USER)));
  // query_only read, so building the preview does not add a profile view.
  map.views = dataUri(await renderViewsCard(await fetchViews(`${USER}.${USER.toLowerCase()}`)));
  // Sample tracks, so the optional Spotify card can be checked before its secrets exist.
  map.spotify = dataUri(await renderSpotifyCard({ nowPlaying: true, tracks: [
    { title: "Rise", artist: "League of Legends, The Glitch Mob, Mako", art: null, playedAt: null },
    { title: "Legends Never Die", artist: "Against The Current", art: null, playedAt: new Date(Date.now() - 3600e3).toISOString() },
    { title: "Warriors", artist: "Imagine Dragons", art: null, playedAt: new Date(Date.now() - 86400e3).toISOString() },
  ] }));
  const avatar = Buffer.from(await (await fetch(`https://github.com/${USER}.png?size=200`)).arrayBuffer());
  const avatarType = avatar[0] === 0xff ? "image/jpeg" : "image/png";
  map.avatar = `data:${avatarType};base64,${avatar.toString("base64")}`;
  map.readme = esc(await readFile(join(ROOT, "README.md"), "utf8"));
  const html = tpl.replace(/\{\{([\w-]+)\}\}/g, (_, k) => {
    if (!(k in map)) throw new Error(`missing {{${k}}}`);
    return map[k];
  });
  await mkdir(join(ROOT, "preview"), { recursive: true });
  await writeFile(join(ROOT, "preview", "index.html"), html);
  console.log(`preview/index.html  ${(html.length / 1024).toFixed(1)} KB`);
}
