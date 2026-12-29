// Profile views as a sketched button, matching the LinkedIn/Portfolio/Instagram buttons.
// visitor-badge.laobi.icu still does the counting: the README keeps its badge as a 1px image, and
// this script reads the total with query_only=true, which does not add a view.
// Run hourly by the profile workflow: node .github/scripts/views-card.mjs <page_id> <out.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { arc, boil, C, css, fonts, spline, still, svg } from "./sketch.mjs";

export async function fetchViews(pageId) {
  const svg = await (await fetch(`https://visitor-badge.laobi.icu/badge?page_id=${encodeURIComponent(pageId)}&query_only=true`)).text();
  const counts = [...svg.matchAll(/>(\d+)<\/text>/g)].map((m) => Number(m[1]));
  // A page id nobody has viewed yet has no counter ("Count API Failed"); show 0 until the first visit.
  if (!counts.length) {
    if (svg.includes("Count API Failed")) return 0;
    throw new Error("Could not read the view count");
  }
  return counts[counts.length - 1];
}

export async function renderViewsCard(views) {
  const W = 240, H = 60;
  const value = views.toLocaleString("en-US");
  const lid = spline([[14, 31], [22, 21], [32, 18], [42, 22], [49, 31]]), low = spline([[49, 31], [41, 39], [31, 42], [21, 39], [14, 31]]);
  return svg(W, H, {
    title: `${value} profile views`, label: `${value} profile views`,
    style: (await fonts(value, "views")) + css(".look{animation:look 5s ease-in-out infinite}@keyframes look{0%,40%,100%{transform:none}50%,62%{transform:translateX(-6px)}72%,84%{transform:translateX(6px)}}"),
    body: `<rect width="${W}" height="${H}" fill="${C.paper}"/>
${boil(721, (p) => p.box(6, 6, W - 12, H - 12, { w: 1.6, over: 4, passes: 2 }))}
${boil(722, (p) => p.path(lid, { w: 1.9, step: 999 }).path(low, { w: 1.4, step: 999 }).line(20, 19, 16, 13, { w: 1.3, passes: 1 }).line(32, 15, 32, 9, { w: 1.3, passes: 1 }).line(43, 19, 48, 13, { w: 1.3, passes: 1 }))}
<g class="look">${still(723, (p) => p.oval(32, 30, 7, 7, { w: 1.5, amp: 0.3 }).hatch(arc(32, 30, 7, 7), { gap: 2.2, o: 0.8, loose: 0 }))}</g>
<text class="t" x="66" y="40" font-size="27" fill="${C.ink}">${value}<tspan class="b" font-size="20" dx="8" fill="${C.mid}">views</tspan></text>`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [pageId, out] = process.argv.slice(2);
  const views = await fetchViews(pageId);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, await renderViewsCard(views));
  console.log(`views: ${views}`);
}
