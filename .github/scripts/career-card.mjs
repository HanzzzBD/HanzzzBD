// The activity card: contributions, streaks, totals and languages, over a mountain ridge that is really a
// chart of the last 20 weeks.
// Replaces the github-readme-stats and streak-stats cards. Public repositories only.
// Run by the profile workflow: GITHUB_TOKEN=... node .github/scripts/career-card.mjs <user> <out.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { fetchTotal, rankFor } from "./rank-card.mjs";
import { boil, C, css, esc, flock, fonts, heading, loop, sheet, svg } from "./sketch.mjs";
import { ridge } from "./scenes.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

async function gql(token, query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "career-card" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

export async function fetchStats(user, token) {
  const base = await gql(token, `query($login:String!, $prs:String!, $issues:String!) {
    user(login:$login) {
      createdAt
      repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100) {
        nodes { stargazerCount languages(first:10, orderBy:{field:SIZE, direction:DESC}) { edges { size node { name color } } } }
      }
      repositoriesContributedTo(first:1, privacy:PUBLIC, contributionTypes:[COMMIT, PULL_REQUEST, ISSUE, REPOSITORY]) { totalCount }
      contributionsCollection { totalCommitContributions }
    }
    prs: search(query:$prs, type:ISSUE, first:0) { issueCount }
    issues: search(query:$issues, type:ISSUE, first:0) { issueCount }
  }`, { login: user, prs: `author:${user} type:pr is:public`, issues: `author:${user} type:issue is:public` });
  const u = base.user;

  // The calendar API returns at most a year per call, so ask for every year since the account was made.
  const firstYear = new Date(u.createdAt).getUTCFullYear();
  const thisYear = new Date().getUTCFullYear();
  const parts = [];
  for (let y = firstYear; y <= thisYear; y++)
    parts.push(`y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z") { contributionCalendar { weeks { contributionDays { date contributionCount } } } }`);
  const cal = await gql(token, `query($login:String!) { user(login:$login) { ${parts.join("\n")} } }`, { login: user });
  const today = new Date().toISOString().slice(0, 10);
  const days = Object.values(cal.user)
    .flatMap((c) => c.contributionCalendar.weeks.flatMap((w) => w.contributionDays))
    .filter((d) => d.date >= u.createdAt.slice(0, 10) && d.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const langs = {};
  let stars = 0;
  for (const r of u.repositories.nodes) {
    stars += r.stargazerCount;
    for (const e of r.languages.edges) {
      langs[e.node.name] ??= { size: 0, color: e.node.color || C.muted };
      langs[e.node.name].size += e.size;
    }
  }
  const langTotal = Object.values(langs).reduce((a, l) => a + l.size, 0) || 1;
  const languages = Object.entries(langs)
    .map(([name, l]) => ({ name, color: l.color, pct: (l.size / langTotal) * 100 }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 8);

  return {
    createdAt: u.createdAt,
    days,
    stars,
    languages,
    commits: u.contributionsCollection.totalCommitContributions,
    prs: base.prs.issueCount,
    issues: base.issues.issueCount,
    contributedTo: u.repositoriesContributedTo.totalCount,
  };
}

// Stamps for the trail book, earned from the last 365 days of contributions.
export function ceremonies(days) {
  const year = days.slice(-365);
  let run = 0, best = 0, gap = 0, comeback = false;
  for (const d of year) {
    if (d.contributionCount > 0) {
      run++; best = Math.max(best, run);
      if (gap >= 30) comeback = true;
      gap = 0;
    } else { run = 0; gap++; }
  }
  const weekend = (d) => [0, 6].includes(new Date(`${d.date}T00:00:00Z`).getUTCDay());
  return [
    { name: "Seven Sunrises", rule: "7-day streak", earned: best >= 7 },
    { name: "Downpour", rule: "5+ in one day", earned: year.some((d) => d.contributionCount >= 5) },
    { name: "Spring Again", rule: "Back after 30+ days", earned: comeback },
    { name: "Weekend Hike", rule: "10+ on a weekend", earned: year.some((d) => weekend(d) && d.contributionCount >= 10) },
  ];
}

export function streaks(days) {
  let longest = { len: 0, start: null, end: null };
  let run = { len: 0, start: null };
  for (const d of days) {
    if (d.contributionCount > 0) {
      run = run.len ? { len: run.len + 1, start: run.start } : { len: 1, start: d.date };
      if (run.len > longest.len) longest = { len: run.len, start: run.start, end: d.date };
    } else run = { len: 0, start: null };
  }
  // Today not having a contribution yet doesn't break the streak.
  let i = days.length - 1;
  if (i >= 0 && days[i].contributionCount === 0) i--;
  let cur = { len: 0, start: null, end: i >= 0 ? days[i].date : null };
  while (i >= 0 && days[i].contributionCount > 0) { cur.len++; cur.start = days[i].date; i--; }
  return { current: cur, longest };
}

const fmt = (iso, year = false) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}${year ? `, ${y}` : ""}`;
};
const range = (s, e, year) => (!s ? "No active streak" : s === e ? fmt(s, year) : `${fmt(s)} – ${fmt(e, year)}`);

// Eight languages in one ink: each gets its own hatching instead of a colour.
const INKS = [
  { angle: -55, gap: 2.4, w: 1.6, o: 0.95 }, { angle: 35, gap: 3.6, w: 1.4, o: 0.8, cross: true }, { angle: -55, gap: 5, w: 1.2, o: 0.75 }, { angle: 90, gap: 4, w: 1.2, o: 0.7 },
  { angle: 0, gap: 4.5, w: 1.2, o: 0.7 }, { angle: 45, gap: 6, w: 1.1, o: 0.6 }, { angle: 90, gap: 8, w: 1, o: 0.55 }, { angle: 0, gap: 40, w: 0.8, o: 0.4 },
];
function swatch(p, x, y, w, h, i) {
  const ink = INKS[i % INKS.length], q = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  p.hatch(q, { ...ink, loose: 0.5 });
  if (ink.cross) p.hatch(q, { ...ink, angle: ink.angle - 90, loose: 0.5 });
  return p.box(x, y, w, h, { w: 1.3, over: 1.5, amp: 0.4 });
}

function stamp(c, x, y, i) {
  const w = 172, h = 62;
  return `<g opacity="${c.earned ? 1 : 0.6}"><title>${c.name}: ${c.rule}${c.earned ? "" : " (not yet)"}</title>
${boil(1010 + i, (p) => { p.box(x, y, w, h, { w: c.earned ? 1.7 : 1, o: c.earned ? 0.85 : 0.5, over: 4, passes: c.earned ? 2 : 1 }); if (c.earned) p.hatch([[x + 2, y + 2], [x + 15, y + 2], [x + 15, y + h - 2], [x + 2, y + h - 2]], { gap: 3.4, o: 0.7, loose: 1 }); })}
<text class="t" x="${x + 26}" y="${y + 28}" font-size="18" fill="${C.ink}">${c.name}</text>
<text class="b" x="${x + 26}" y="${y + 49}" font-size="14.5" fill="${C.mid}">${c.earned ? c.rule : "Not yet"}</text></g>`;
}

export async function renderCareerCard(stats, last365) {
  const W = 1200, H = 736;
  const total = stats.days.reduce((a, d) => a + d.contributionCount, 0);
  const { current, longest } = streaks(stats.days);
  const r = rankFor(last365);
  const stamps = ceremonies(stats.days);
  const unit = (n) => (n === 1 ? "day" : "days");
  const kpis = [
    { label: "Total contributions", value: total.toLocaleString("en-US"), unit: "", sub: `Since ${fmt(stats.createdAt.slice(0, 10), true)}` },
    { label: "Current streak", value: String(current.len), unit: unit(current.len), sub: range(current.start, current.end, false) },
    { label: "Longest streak", value: String(longest.len), unit: unit(longest.len), sub: range(longest.start, longest.end, true) },
  ];
  const rows = [
    ["Commits", "last year", stats.commits], ["Pull requests", "", stats.prs], ["Issues", "", stats.issues],
    ["Stars earned", "", stats.stars], ["Contributed to", "last year", stats.contributedTo],
  ];
  const langs = stats.languages;
  const sub = `Public repos, now at the ${r.name}`;

  const colW = 368;
  const kpiEls = kpis.map((k, i) => { const x = 48 + i * colW; return `<g class="up" style="animation-delay:${(0.1 + i * 0.1).toFixed(1)}s">
<text class="b" x="${x}" y="164" font-size="19" fill="${C.mid}">${k.label}</text>
<text class="t" x="${x}" y="228" font-size="62" fill="${C.ink}">${k.value}${k.unit ? `<tspan class="b" font-size="22" dx="10" fill="${C.mid}">${k.unit}</tspan>` : ""}</text>
<text class="b" x="${x}" y="260" font-size="18" fill="${C.ink}">${esc(k.sub)}</text></g>`; }).join("");

  // The last 20 weeks, oldest on the left.
  const recent = stats.days.slice(-140).map((d) => d.contributionCount);
  const weekly = Array.from({ length: 20 }, (_, i) => recent.slice(Math.max(0, recent.length - (20 - i) * 7), recent.length - (19 - i) * 7).reduce((a, b) => a + b, 0));
  const best = weekly.indexOf(Math.max(...weekly)), ry = 440;
  const { art, peaks } = ridge(48, ry, W - 96, 112, weekly, 1001);
  const bestText = `${weekly[best]} in the best week`;
  const bx = Math.min(W - 160, Math.max(160, peaks[best][0]));

  const py = 520, lx = 640, barW = W - 48 - lx;
  const rowEls = rows.map(([k, note, v], i) => `<text class="b" x="48" y="${py + 40 + i * 34}" font-size="20" fill="${C.ink}">${k}${note ? `<tspan font-size="16" dx="8" fill="${C.mid}">${note}</tspan>` : ""}</text><text class="t" x="560" y="${py + 40 + i * 34}" text-anchor="end" font-size="24" fill="${C.ink}">${v.toLocaleString("en-US")}</text>`).join("");
  const rules = boil(1003, (p) => { for (let i = 0; i < rows.length; i++) p.line(48, py + 50 + i * 34, 560, py + 50 + i * 34, { w: 0.9, o: 0.35, passes: 1 }); });
  const shown = langs.reduce((a, l) => a + l.pct, 0) || 1;
  let acc = 0;
  const bar = boil(1004, (p) => { acc = 0; langs.forEach((l, i) => { const w = (l.pct / shown) * barW; swatch(p, lx + acc, py + 20, Math.max(2, w - 3), 26, i); acc += w; }); });
  const keyEls = langs.map((l, i) => { const x = lx + (i % 2) * (barW / 2 + 10), y = py + 84 + Math.floor(i / 2) * 32; return `<text class="b" x="${x + 32}" y="${y}" font-size="19" fill="${C.ink}">${esc(l.name)}</text><text class="b" x="${x + barW / 2 - 14}" y="${y}" text-anchor="end" font-size="17" fill="${C.mid}">${l.pct.toFixed(1)}%</text>`; }).join("");
  const keys = boil(1005, (p) => langs.forEach((_, i) => swatch(p, lx + (i % 2) * (barW / 2 + 10), py + 69 + Math.floor(i / 2) * 32, 20, 16, i)));

  return svg(W, H, {
    title: "Activity",
    label: `Activity: ${total} total contributions since ${fmt(stats.createdAt.slice(0, 10), true)}, current streak ${current.len} days, longest streak ${longest.len} days. ${stats.commits} commits last year, ${stats.prs} pull requests, ${stats.issues} issues, ${stats.stars} stars. Top languages: ${langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(", ")}. Weekly contributions, last 20 weeks: ${weekly.join(", ")}.`,
    style: (await fonts(["ActivityTotalsLanguages", ...stamps.map((c) => c.name), ...kpis.map((k) => k.value), "0123456789,"].join(""), [sub, "Not yetdaysThe last 20 weeks%.0123456789", bestText, ...stamps.map((c) => c.rule), ...kpis.map((k) => k.label + k.sub), ...rows.map((q) => q[0] + q[1]), ...langs.map((l) => l.name)].join(""))) + css(),
    defs: `<clipPath id="view"><rect x="15" y="0" width="${W - 30}" height="${ry}"/></clipPath>`,
    body: `${sheet(W, H, { seed: 1002 })}${heading(48, 72, "Activity", sub)}
${stamps.map((c, i) => stamp(c, W - 48 - (4 - i) * 184 + 12, 40, i)).join("")}
<g clip-path="url(#view)">${loop(1200, 75, boil(1006, (p) => p.cloud(80, 372, 170, 30).cloud(560, 356, 200, 34).cloud(940, 380, 160, 28)))}
${flock("M-60 330C300 290 700 380 1260 300", 23, [[0, 0, 0.75], [-26, 10, 0.6], [-30, -9, 0.6]], 9)}</g>
${art}
<text class="b" x="48" y="${ry + 28}" font-size="17" fill="${C.mid}">The last 20 weeks</text>
<text class="b" x="${bx.toFixed(0)}" y="${(peaks[best][1] - 12).toFixed(0)}" text-anchor="middle" font-size="17" fill="${C.ink}" stroke="${C.paper}" stroke-width="7" paint-order="stroke">${bestText}</text>
${boil(1007, (p) => p.line(48 + colW - 28, 150, 48 + colW - 28, 262, { w: 1.1, o: 0.5 }).line(48 + colW * 2 - 28, 150, 48 + colW * 2 - 28, 262, { w: 1.1, o: 0.5 }))}
${kpiEls}
<text class="t" x="48" y="${py}" font-size="24" fill="${C.ink}">Totals</text><text class="t" x="${lx}" y="${py}" font-size="24" fill="${C.ink}">Languages</text>
${rules}${rowEls}${bar}${keys}${keyEls}`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [user, out] = process.argv.slice(2);
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is required");
  const [stats, last365] = await Promise.all([fetchStats(user, token), fetchTotal(user)]);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, await renderCareerCard(stats, last365));
  const s = streaks(stats.days);
  console.log(`career: ${stats.days.length} days, streak ${s.current.len} (longest ${s.longest.len}), ${stats.languages.length} languages`);
}
