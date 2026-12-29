// Recently played on Spotify, as a sketched card the same size as the rank card.
// Needs SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SPOTIFY_REFRESH_TOKEN (set them once with
// `node .github/scripts/spotify-auth.mjs`). Without them it exits quietly and writes nothing.
// Run hourly by the profile workflow: node .github/scripts/spotify-card.mjs <out.svg>
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { arc, boil, C, css, esc, fonts, heading, sheet, still, svg } from "./sketch.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TZ_OFFSET_H = 7; // times are shown in WIB

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

async function accessToken({ clientId, clientSecret, refreshToken }) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  const json = await res.json();
  if (!json.access_token) throw new Error(`Spotify token refresh failed: ${json.error_description || json.error || res.status}`);
  return json.access_token;
}

async function art(url) {
  if (!url) return null;
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

const smallest = (images = []) => [...images].sort((a, b) => a.width - b.width)[0]?.url;

export async function fetchTracks(creds) {
  const token = await accessToken(creds);
  const headers = { Authorization: `Bearer ${token}` };
  const now = await fetch("https://api.spotify.com/v1/me/player/currently-playing", { headers });
  const playing = now.status === 200 ? await now.json() : null;
  const recent = await (await fetch("https://api.spotify.com/v1/me/player/recently-played?limit=3", { headers })).json();
  const tracks = (recent.items || []).map((it) => ({ track: it.track, playedAt: it.played_at }));
  if (playing?.is_playing && playing.item?.type === "track") {
    tracks.unshift({ track: playing.item, playedAt: null });
  }
  const seen = new Set();
  const out = [];
  for (const { track, playedAt } of tracks) {
    if (seen.has(track.id) || out.length === 3) continue;
    seen.add(track.id);
    out.push({
      title: track.name,
      artist: track.artists.map((a) => a.name).join(", "),
      art: await art(smallest(track.album?.images)),
      playedAt,
    });
  }
  return { nowPlaying: Boolean(playing?.is_playing), tracks: out };
}

function when(iso) {
  if (!iso) return "Now";
  const t = new Date(Date.parse(iso) + TZ_OFFSET_H * 3600e3);
  const today = new Date(Date.now() + TZ_OFFSET_H * 3600e3);
  const hhmm = `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
  const day = (d) => Math.floor(d.getTime() / 86400e3);
  const diff = day(today) - day(t);
  if (diff === 0) return `Today ${hhmm}`;
  if (diff === 1) return `Yesterday ${hhmm}`;
  return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}`;
}

export async function renderSpotifyCard({ nowPlaying, tracks }) {
  const W = 400, H = 260;
  const head = nowPlaying ? "Now playing" : "Recently played";
  // Titles are clipped to fit beside the right-aligned time; the first track gets the turning record.
  const rows = tracks.map((t) => { const at = when(t.playedAt); return { at, art: t.art, title: clip(t.title, Math.floor((286 - at.length * 7.5) / 10)), artist: clip(t.artist, 36) }; });
  const record = still(1101, (p) => {
    p.fill(arc(0, 0, 21, 21)).oval(0, 0, 21, 21, { w: 1.6, amp: 0.4 });
    for (const q of [17, 13.5, 10]) p.oval(0, 0, q, q, { w: 0.8, o: 0.5, amp: 0.3, passes: 1 });
    p.hatch([[0, 0], [20, -6], [17, -13]], { gap: 2.4, o: 0.6 }).hatch([[0, 0], [-20, 6], [-17, 13]], { gap: 2.4, o: 0.6 }).fill(arc(0, 0, 6, 6)).oval(0, 0, 6, 6, { w: 1.3, amp: 0.2, passes: 1 }).oval(0, 0, 1.2, 1.2, { w: 1.4, passes: 1 });
  });
  const rowEls = rows.map((r, i) => {
    const y = 92 + i * 60;
    const cover = i === 0 ? `<g transform="translate(48 ${y})"><g${nowPlaying ? ' style="transform-origin:0 0;animation:spin 4s linear infinite"' : ""}>${record}</g></g>`
      : `${r.art ? `<image href="${r.art}" x="29" y="${y - 19}" width="38" height="38" style="filter:grayscale(1)"/>` : ""}${boil(1110 + i, (p) => { p.box(29, y - 19, 38, 38, { w: 1.4, over: 2 }); if (!r.art) p.hatch([[30, y - 18], [66, y - 18], [66, y + 18], [30, y + 18]], { gap: 5, o: 0.4 }); })}`;
    return `<g class="up" style="animation-delay:${(0.15 + i * 0.12).toFixed(2)}s">${cover}
<text class="b" x="84" y="${y - 1}" font-size="19" fill="${C.ink}">${esc(r.title)}</text>
<text class="b" x="84" y="${y + 19}" font-size="14" fill="${C.mid}">${esc(r.artist)}</text>
<text class="b" x="${W - 26}" y="${y - 1}" text-anchor="end" font-size="14" fill="${C.mid}">${esc(r.at)}</text></g>`;
  }).join("");
  return svg(W, H, {
    title: head,
    label: `${head} on Spotify: ${tracks.map((r) => `${r.title} by ${r.artist}`).join("; ")}`,
    style: (await fonts(head, ["Spotify", ...rows.map((r) => r.title + r.artist + r.at)].join(""))) + css("@keyframes spin{to{transform:rotate(360deg)}}"),
    body: `${sheet(W, H, { inset: 9, seed: 1100 })}${heading(26, 44, head, "", 24)}<text class="b" x="${W - 26}" y="42" text-anchor="end" font-size="15" fill="${C.mid}">Spotify</text>${rowEls}`,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out] = process.argv.slice(2);
  const creds = { clientId: process.env.SPOTIFY_CLIENT_ID, clientSecret: process.env.SPOTIFY_CLIENT_SECRET, refreshToken: process.env.SPOTIFY_REFRESH_TOKEN };
  if (!creds.clientId || !creds.clientSecret || !creds.refreshToken) {
    console.log("spotify: secrets not set, skipping");
    process.exit(0);
  }
  const data = await fetchTracks(creds);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, await renderSpotifyCard(data));
  console.log(`spotify: ${data.tracks.length} tracks${data.nowPlaying ? " (now playing)" : ""}`);
}
