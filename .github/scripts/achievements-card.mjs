// The achievements card: competition results read from my portfolio site, so a new result only has to be
// added there. Shows the best three and counts the rest.
// Run by the profile workflow: node .github/scripts/achievements-card.mjs <site url> <out.svg>
// If the site is down or its markup changed, the card that is already published is kept.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { boil, C, css, esc, flock, fonts, heading, sheet, svg, swing } from "./sketch.mjs";

const SHOWN = 3;
// The site sometimes gives a place ("Bandung") where others give a level. These two were confirmed by hand;
// a level written on the site itself always wins.
const LEVELS = { "IDTC 2026": "National", "SATU CREANOVA 2026": "National" };
const levelOf = (event, scope) =>
  scope.match(/\b(International|National|Provincial|Regional|City)\b/i)?.[1] ?? LEVELS[event] ?? (/^West Java$/i.test(scope) ? "Provincial" : "");
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (html) => html
  .replace(/<!--[\s\S]*?-->|<[^>]+>/g, "")
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, dec, hex, name) => (dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : ENTITIES[name] ?? m))
  .replace(/\s+/g, " ").trim();
// "2nd Place" -> 2; anything without a place (finalist, honourable mention) ranks after every place.
const place = (result) => Number(result.match(/^(\d+)(?:st|nd|rd|th)\b/i)?.[1] ?? Infinity);

export function parseAwards(html) {
  const pick = (block, re) => text(block.match(re)?.[1] ?? "");
  return html.split(/<div class="award-name"/).slice(1).map((block) => {
    const event = pick(block, /<h3[^>]*>([\s\S]*?)<\/h3>/);
    const [field = "", scope = ""] = pick(block, /<\/h3>\s*<span[^>]*>([\s\S]*?)<\/span>/).split(" / ");
    return { block, event, field, scope, level: levelOf(event, scope) };
  }).map(({ block, ...award }) => ({
    ...award,
    result: pick(block, /class="award-result[^"]*"[^>]*>([\s\S]*?)<\/span>/),
    year: pick(block, /class="award-year[^"]*"[^>]*>([\s\S]*?)<\/span>/),
  })).filter((a) => a.event && a.result)
    .sort((a, b) => (place(a.result) === place(b.result) ? 0 : place(a.result) - place(b.result)) || Number(b.year) - Number(a.year) || 0);
}

export async function fetchAwards(url) {
  const res = await fetch(url, { headers: { "User-Agent": "achievements-card" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const awards = parseAwards(await res.text());
  if (!awards.length) throw new Error("no awards found in the page, its markup may have changed");
  return awards;
}

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function renderAchievementsCard(awards) {
  const W = 400, H = 260;
  const rows = awards.slice(0, SHOWN).map((a) => {
    const placed = place(a.result) < Infinity;
    const size = Math.max(14, Math.min(19, 520 / a.event.length)); // long names shrink before they are cut
    return { size, badge: placed ? a.result.split(" ")[0] : "★", event: clip(a.event, Math.floor(280 / (size * 0.56))), detail: clip([placed ? (a.level ? `${a.level} level` : a.scope) : `${a.level} ${a.result}`.trim(), a.field].filter(Boolean).join(", "), 38) };
  });
  const rest = awards.length - rows.length, more = rest > 0 ? `+${rest} more` : "";
  const rowEls = rows.map((a, i) => {
    const y = 92 + i * 60, cx = 48;
    // A rosette per result; its ribbons hang and swing.
    const tails = boil(520 + i, (p) => { for (const k of [-1, 1]) { const q = [[k * 3, 8], [k * 11, 8], [k * 15, 34], [k * 9, 29], [k * 4, 34]]; p.fill(q).path([...q, q[0]], { w: 1.2, amp: 0.4, passes: 1 }).hatch(q, { gap: 3, o: 0.6, loose: 1 }); } });
    const face = boil(530 + i, (p) => {
      const petals = Array.from({ length: 33 }, (_, k) => { const t = (k * Math.PI) / 16, r = k % 2 ? 17.5 : 21; return [r * Math.cos(t), r * Math.sin(t)]; });
      p.fill(petals).path(petals, { step: 999, w: 1.4, amp: 0.4 }).oval(0, 0, 14, 14, { w: 1.1, passes: 1 });
    });
    return `<g class="up" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s">
<g transform="translate(${cx} ${y})">${swing(0, 0, 5, 2.4, tails, i * 0.8)}${face}<text class="t" x="0" y="5" text-anchor="middle" font-size="13" fill="${C.ink}">${esc(a.badge)}</text></g>
<text class="t" x="86" y="${y}" font-size="${a.size.toFixed(1)}" fill="${C.ink}">${esc(a.event)}</text>
<text class="b" x="86" y="${y + 20}" font-size="14" fill="${C.mid}">${esc(a.detail)}</text>
</g>`;
  }).join("");
  return svg(W, H, {
    title: "Achievements",
    label: `Achievements: ${awards.map((a) => `${a.result}, ${a.event}${a.event.includes(a.year) ? "" : ` ${a.year}`}${a.level ? `, ${a.level.toLowerCase()} level` : ""}`).join("; ")}`,
    style: (await fonts(["Achievements", ...rows.map((a) => a.event + a.badge)].join(""), [more, ...rows.map((a) => a.detail)].join(""))) + css(),
    body: `${sheet(W, H, { inset: 9, seed: 501 })}${heading(26, 44, "Achievements", "", 24)}
${flock("M200 62C250 30 300 56 430 60", 9, [[0, 0, 0.6], [-18, 8, 0.5], [-20, -7, 0.45]])}
${more ? `<text class="b" x="${W - 26}" y="42" text-anchor="end" font-size="15" fill="${C.mid}">${more}</text>` : ""}${rowEls}`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [url, out] = process.argv.slice(2);
  let card, note;
  try {
    const awards = await fetchAwards(url);
    card = await renderAchievementsCard(awards);
    note = `achievements: ${awards.length} results, best: ${awards[0].result} at ${awards[0].event}`;
  } catch (e) {
    // The workflow replaces the whole output branch, so the published card has to be carried over.
    const kept = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || "HanzzzBD/HanzzzBD"}/output/achievements.svg`;
    const res = await fetch(kept, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw e;
    card = await res.text();
    note = `::warning::achievements: ${e.message}; kept the published card`;
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, card);
  console.log(note);
}
