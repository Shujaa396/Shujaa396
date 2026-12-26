import fs from 'node:fs/promises';
import path from 'node:path';

const dir = path.dirname(new URL(import.meta.url).pathname);
const cfg = JSON.parse(await fs.readFile(path.join(dir, 'config.json'), 'utf8'));
const out = path.join(dir, 'cards');
await fs.mkdir(out, { recursive: true });

/* ---------- data (live if fetch.mjs ran, otherwise clearly-labelled sample) ---------- */
let d;
try { d = JSON.parse(await fs.readFile(path.join(dir, 'data/github.json'), 'utf8')); }
catch {
  d = {
    sample: true, contributions: 428, currentStreak: 4, longestStreak: 18, longestStart: '2026-03-01', longestEnd: '2026-03-18',
    pullRequests: 12, issues: 7, stars: 24, repos: 22,
    calendar: Array.from({ length: 371 }, (_, i) => ({ date: new Date(Date.now() - (370 - i) * 86400000).toISOString().slice(0, 10), contributionCount: i % 9 === 0 ? 0 : (i * 7) % 5 })),
    languages: [{ name: 'TypeScript', percent: 38 }, { name: 'JavaScript', percent: 29 }, { name: 'Python', percent: 18 }, { name: 'CSS', percent: 9 }, { name: 'Other', percent: 6 }]
  };
}

/* ---------- avatar (embedded so it renders inside <img> SVGs) ---------- */
let avatar = '';
try {
  const r = await fetch(cfg.avatarUrl + '?size=240');
  if (r.ok) avatar = 'data:' + (r.headers.get('content-type') || 'image/png') + ';base64,' + Buffer.from(await r.arrayBuffer()).toString('base64');
} catch { /* falls back to a plain circle */ }

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const T = (x, y, s, cls = 'body', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(s)}</text>`;
const cw = (s, size) => Math.ceil(String(s).length * size * 0.6);
const wrapText = (s, max, lines = 2) => {
  const o = []; let line = '';
  for (const w of String(s).split(' ')) {
    if ((line + ' ' + w).trim().length > max) { o.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) o.push(line);
  if (o.length > lines) { o.length = lines; o[lines - 1] = o[lines - 1].replace(/.{0,3}$/, '') + '…'; }
  return o;
};
const hash7 = s => { let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, '0').slice(0, 7); };
const LANG = { JavaScript: '#F1E05A', TypeScript: '#3178C6', Python: '#3572A5', Dart: '#00B4AB', HTML: '#E34C26', CSS: '#563D7C', 'C#': '#178600' };

const mono = pts => {
  const n = pts.length, dx = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], q = a * a + b * b;
    if (q > 9) { const k = 3 / Math.sqrt(q); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += `C${(pts[i][0] + h).toFixed(1)},${(pts[i][1] + t[i] * h).toFixed(1)} ${(pts[i + 1][0] - h).toFixed(1)},${(pts[i + 1][1] - t[i + 1] * h).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`; }
  return d;
};
const fmtDate = (s, o = { month: 'short', day: 'numeric' }) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
const mix = (a, b, t) => { const q = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = q(a), B = q(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const css = (c, w, extra = '') => `<style>
text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace}
.bg{fill:${c.bg}}.bd{fill:none;stroke:${c.border};stroke-width:2}
.title{font-weight:800;font-size:24px;fill:${c.text};letter-spacing:3px}
.body{font-weight:500;font-size:18px;fill:${c.text}}
.h3{font-weight:700;font-size:20px;fill:${c.text}}
.val{font-weight:800;font-size:22px;fill:${c.text}}
.num{font-weight:800;font-size:44px;fill:${c.text}}
.big{font-weight:800;font-size:56px;fill:${c.text}}
.small{font-weight:500;font-size:13px;fill:${c.muted};letter-spacing:1px}
.desc{font-weight:500;font-size:14px;fill:${c.muted}}
.tag{font-weight:600;font-size:12px;fill:${c.text}}
.pill{font-weight:600;font-size:16px}
.acc{fill:${c.high}}
.pop{transform-box:fill-box;transform-origin:center;animation:pop 6s ease-in-out infinite backwards}
.cell{animation:cell 7s ease-in-out infinite backwards}
.rise{animation:rise 14s ease-out infinite backwards}
.growy{transform-box:fill-box;transform-origin:center bottom;animation:growy 10s cubic-bezier(.2,.8,.2,1) infinite backwards}
.nudge{animation:nudge 1.8s ease-in-out infinite}
.bld{transform-box:fill-box;transform-origin:center bottom;animation:bld 20s cubic-bezier(.2,.8,.2,1) infinite backwards}
.win{animation:win 4s steps(1) infinite}
.road{animation:road 1.2s linear infinite}
.car{animation:car 16s linear infinite}
.car2{animation:car2 22s linear infinite}
.bub{animation:bub 7s linear infinite backwards}
.bob{animation:bob 2.4s ease-in-out infinite}
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 10s cubic-bezier(.2,.8,.2,1) infinite backwards}
.blink{animation:blink 1.1s step-end infinite}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.2s ease-in-out infinite}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 28s linear infinite}
.sheen{animation:sheen 10s ease-in-out infinite}
.orb{animation:drift 18s ease-in-out infinite alternate}
.o2{animation-duration:23s;animation-direction:alternate-reverse}
.o3{animation-duration:29s}
@keyframes pop{0%,100%{opacity:.18;transform:scale(.6)}40%,60%{opacity:1;transform:scale(1)}}
@keyframes cell{0%,100%{opacity:.28}35%,65%{opacity:1}}
@keyframes growy{0%{transform:scaleY(0)}16%,84%{transform:scaleY(1)}96%,100%{transform:scaleY(0)}}
@keyframes nudge{0%,100%{transform:translate(0,0)}50%{transform:translate(4px,-4px)}}
@keyframes bld{0%{transform:scaleY(0);opacity:0}7%,90%{transform:scaleY(1);opacity:1}97%,100%{transform:scaleY(0);opacity:0}}
@keyframes win{0%,55%{opacity:1}56%,70%{opacity:.12}71%,100%{opacity:1}}
@keyframes road{to{stroke-dashoffset:-26}}
@keyframes car{from{transform:translateX(-60px)}to{transform:translateX(1340px)}}
@keyframes car2{from{transform:translateX(1340px)}to{transform:translateX(-60px)}}
@keyframes bub{0%{transform:translateY(0);opacity:0}15%{opacity:.75}100%{transform:translateY(-170px);opacity:0}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes rise{0%{opacity:0;transform:translateY(14px)}8%,84%{opacity:1;transform:none}94%,100%{opacity:0;transform:translateY(-6px)}}
@keyframes grow{0%{transform:scaleX(0)}16%,84%{transform:scaleX(1)}96%,100%{transform:scaleX(0)}}
@keyframes blink{50%{opacity:0}}
@keyframes pulse{0%,100%{opacity:.35;transform:scale(.75)}50%{opacity:1;transform:scale(1)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes sheen{0%,58%{transform:translateX(0)}100%{transform:translateX(${w + 400}px)}}
@keyframes drift{from{transform:translate(-30px,-12px)}to{transform:translate(34px,16px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.sheen{display:none}}
${extra}</style>`;

const seedOf = t => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
const wrap = (w, h, body, c, extra = '', alt = '') => {
  const sd = seedOf(alt || w + 'x' + h), rnd = k => ((sd >>> ((k * 5) % 24)) & 255) / 255, m = Math.min(w, h);
  const orb = k => `<circle class="orb o${k}" cx="${(w * (0.12 + 0.76 * rnd(k))).toFixed(0)}" cy="${(h * (0.15 + 0.7 * rnd(k + 3))).toFixed(0)}" r="${(m * (0.55 + 0.35 * rnd(k + 6)) + 60).toFixed(0)}" fill="url(#go${k})"/>`;
  const glow = (id, col, o) => `<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
  const pw = w - 16, ph = h - 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}">` +
    css(c, w, extra) +
    `<defs><clipPath id="cl"><rect width="${w}" height="${h}" rx="22"/></clipPath>` +
    `<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="${c.high}" stop-opacity="0"/><stop offset=".5" stop-color="${c.high}" stop-opacity=".12"/><stop offset="1" stop-color="${c.high}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.g1}"/><stop offset="1" stop-color="${c.g2}"/></linearGradient>` +
    glow('go1', c.high, 0.6) + glow('go2', c.o3, 0.55) + glow('go3', c.mid, 0.5) +
    `<linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${c.hiO}"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="${(c.hiO * 0.5).toFixed(2)}"/></linearGradient>` +
    `<linearGradient id="gh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${(c.hiO * 0.4).toFixed(2)}"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" rx="22" fill="url(#bgg)"/>` +
    `<g clip-path="url(#cl)">${orb(1)}${orb(2)}${orb(3)}</g>` +
    `<rect x="8" y="8" width="${pw}" height="${ph}" rx="16" fill="#fff" fill-opacity="${c.paneO}"/>` +
    `<rect x="8" y="8" width="${pw}" height="${ph}" rx="16" fill="url(#gh)"/>` +
    `<rect x="8.75" y="8.75" width="${pw - 1.5}" height="${ph - 1.5}" rx="15.5" fill="none" stroke="url(#gb)" stroke-width="1.5"/>` +
    `<g clip-path="url(#cl)"><rect class="sheen" x="-320" y="0" width="260" height="${h}" fill="url(#sh)"/></g>` +
    body +
    `<rect class="bd" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="22"/></svg>`;
};

const title = (x, s, c) => `<rect class="pulse acc" x="${x}" y="35" width="14" height="14"/>` + T(x + 28, 50, s, 'title');
const shade = (n, c) => n === 0 ? c.empty : n < 3 ? c.low : n < 7 ? c.mid : n < 15 ? c.high : c.max;
const sampleTag = (x, y) => d.sample ? T(x, y, 'SAMPLE DATA', 'small', 'text-anchor="end"') : '';

/* ---------- cards ---------- */
const cards = {};
const calDays = d.calendar.slice(-371);
const calFirst = new Date(calDays[0].date + 'T00:00:00Z').getUTCDay();
const weekly = [], weekStart = [], wk = [0, 0, 0, 0, 0, 0, 0];
calDays.forEach((day, i) => {
  const k = Math.floor((i + calFirst) / 7);
  weekly[k] = (weekly[k] || 0) + day.contributionCount;
  if (!weekStart[k]) weekStart[k] = day.date;
  wk[new Date(day.date + 'T00:00:00Z').getUTCDay()] += day.contributionCount;
});
const activeDays = calDays.filter(x => x.contributionCount > 0).length;
const bestDay = calDays.reduce((a, b) => b.contributionCount > a.contributionCount ? b : a, calDays[0]);
for (const mode of ['light', 'dark']) {
  const c = cfg.colors[mode];
  Object.assign(c, mode === 'light' ? { g1: '#FFF7F2', g2: '#FDE2D9', o3: '#FFB26B', paneO: 0.5, hiO: 0.95 } : { g1: '#1D0D10', g2: '#0A0405', o3: '#FF6A3D', paneO: 0.07, hiO: 0.38 });
  const langColors = [c.max, c.high, c.mid, c.low, c.muted, c.border];

  /* header: avatar, typed name, rotating roles, wave grid */
  {
    const W = 1280, H = 420, nx = 300, ny = 214;
    const R = cfg.roles, N = R.length, per = 3.2, hi = Math.max(1, 100 / N - 6).toFixed(2), end = (100 / N - 1).toFixed(2);
    const extra = `
.tc{animation:tc 1s step-end .4s infinite}
@keyframes tc{0%,49%{fill-opacity:1}50%,100%{fill-opacity:0}}
.role{font-size:24px;font-weight:700;fill:${c.high};animation:role ${(N * per).toFixed(1)}s ease-out infinite backwards}
@keyframes role{0%{opacity:0;transform:translateY(10px)}6%,${hi}%{opacity:1;transform:none}${end}%,100%{opacity:0;transform:translateY(-8px)}}`;
    let body = T(nx, 132, '$ whoami', 'small', 'style="font-size:17px"');
    body += `<text x="${nx}" y="${ny}" class="big">${esc(cfg.fullName)}<tspan class="tc" fill-opacity="0" style="fill:${c.high}">|</tspan></text>`;
    body += `<rect class="grow acc" x="${nx}" y="${ny + 18}" width="96" height="4" rx="2"/>`;
    body += R.map((r, i) => T(nx, 268, r, 'role', `${i ? 'opacity="0" ' : ''}style="animation-delay:${(i * per).toFixed(1)}s"`)).join('');
    body += `<circle class="pulse acc" cx="${nx + 7}" cy="313" r="6"/>` + T(nx + 26, 318, cfg.location, 'body', 'style="font-size:17px"');
    body += T(nx, 378, 'FULL-STACK  /  WEB  /  PRODUCT ENGINEERING', 'small');
    // avatar with rotating dashed ring
    body += `<circle class="spin" cx="150" cy="210" r="104" fill="none" stroke="${c.high}" stroke-width="3" stroke-dasharray="6 14" stroke-linecap="round"/>`;
    body += `<circle cx="150" cy="210" r="90" fill="none" stroke="${c.border}" stroke-width="2"/>`;
    body += avatar
      ? `<clipPath id="av"><circle cx="150" cy="210" r="82"/></clipPath><image href="${avatar}" x="68" y="128" width="164" height="164" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>`
      : `<circle cx="150" cy="210" r="82" fill="${c.low}"/>`;
    // wave grid
    for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) {
      const f = (r + k) % 4 === 0 ? c.high : (r + k) % 4 === 1 ? c.mid : c.low;
      body += `<rect class="pop" style="animation-delay:${(r + k) * 150}ms" x="${1020 + k * 28}" y="${116 + r * 28}" width="20" height="20" rx="5" fill="${f}"/>`;
    }
    body += sampleTag(1240, 400);
    cards['header-' + mode] = wrap(W, H, body, c, extra, `${cfg.fullName}, ${cfg.role}`);
  }

  /* about: terminal window with git log */
  {
    const W = 1280, L = cfg.about, H = 170 + (L.length + 1) * 46;
    let body = ['#E1141A', '#F08A80', '#F7C6BF'].map((f, i) => `<circle cx="${46 + i * 26}" cy="38" r="8" fill="${f}"/>`).join('');
    body += T(640, 44, '~/shujaa  —  zsh', 'small', 'text-anchor="middle"');
    body += `<rect x="1" y="66" width="${W - 2}" height="2" fill="${c.border}"/>`;
    body += T(48, 120, '$', 'body', `style="fill:${c.high}"`);
    body += T(76, 120, 'git log --graph --oneline', 'body');
    L.forEach((s, i) => {
      const y = 176 + i * 46;
      body += `<g class="rise" style="animation-delay:${(0.5 + i * 0.5).toFixed(1)}s">` +
        `<text x="48" y="${y}" class="body" style="font-weight:800;fill:${c.high}">*</text>` +
        T(78, y, hash7(s), 'small', 'style="font-size:15px"') +
        T(170, y, s, 'body') + `</g>`;
    });
    const yc = 176 + L.length * 46;
    body += T(48, yc, '$', 'body', `style="fill:${c.high}"`) + `<rect class="blink acc" x="76" y="${yc - 17}" width="11" height="22"/>`;
    cards['about-' + mode] = wrap(W, H, body, c, '', 'About: ' + L.join('. '));
  }

  /* stack: two counter-scrolling marquees */
  {
    const W = 1280, H = 262, gap = 14, items = cfg.stack, half = Math.ceil(items.length / 2);
    const build = (list, y, off) => {
      const pw = list.map(s => cw(s, 16) + 44), set = pw.reduce((a, b) => a + b + gap, 0);
      let g = '';
      for (let rep = 0; rep < 3; rep++) {
        let x = rep * set;
        list.forEach((s, i) => {
          const hot = (i + off) % 3 === 0;
          g += `<rect x="${x}" y="${y}" width="${pw[i]}" height="52" rx="14" fill="${hot ? c.high : c.low}"/>` +
            `<text x="${x + pw[i] / 2}" y="${y + 33}" class="pill" text-anchor="middle" fill="${hot ? '#fff' : c.text}">${esc(s)}</text>`;
          x += pw[i] + gap;
        });
      }
      return { g, set };
    };
    const r1 = build(items.slice(0, half), 92, 0), r2 = build(items.slice(half), 168, 1);
    const extra = `.m1{animation:m1 ${Math.max(24, r1.set / 55).toFixed(0)}s linear infinite}.m2{animation:m2 ${Math.max(24, r2.set / 55).toFixed(0)}s linear infinite}
@keyframes m1{to{transform:translateX(-${r1.set}px)}}@keyframes m2{from{transform:translateX(-${r2.set}px)}to{transform:translateX(0)}}`;
    let body = title(40, 'TOOLCHAIN / STACK', c) + `<defs><linearGradient id="mg" x1="0" x2="1"><stop offset="0" stop-color="#000"/><stop offset=".08" stop-color="#fff"/><stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="mk"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#mg)"/></mask></defs><g mask="url(#mk)"><g class="m1">${r1.g}</g><g class="m2">${r2.g}</g></g>`;
    cards['stack-' + mode] = wrap(W, H, body, c, extra, 'Tech stack: ' + items.join(', '));
  }

  /* stats: animated bars */
  {
    const m = [['CONTRIBUTIONS', d.contributions], ['PULL REQUESTS', d.pullRequests], ['ISSUES', d.issues], ['STARS', d.stars], ['PUBLIC REPOS', d.repos]];
    let body = title(32, 'GITHUB SIGNALS', c);
    m.forEach(([label, v], i) => {
      const y = 112 + i * 52, w = Math.round(40 + Math.min(526, Math.log10(Number(v || 0) + 1) * 190));
      body += T(32, y, label, 'small') + T(598, y + 2, String(v), 'val', 'text-anchor="end"') +
        `<rect x="32" y="${y + 14}" width="566" height="10" rx="5" fill="${c.empty}"/>` +
        `<rect class="grow acc" style="animation-delay:${i * 180}ms" x="32" y="${y + 14}" width="${w}" height="10" rx="5"/>`;
    });
    body += sampleTag(598, 50);
    cards['stats-' + mode] = wrap(630, 372, body, c, '', 'GitHub stats');
  }

  /* languages: waffle chart */
  {
    const top = d.languages.slice(0, 5).map(l => ({ name: l.name, percent: Number(l.percent) }));
    const rest = Math.max(0, 100 - top.reduce((a, l) => a + l.percent, 0));
    const ls = rest >= 1 ? [...top, { name: 'Other', percent: +rest.toFixed(1) }] : top;
    let acc = 0; const bounds = ls.map(l => (acc += l.percent, Math.round(acc)));
    let body = title(32, 'LANGUAGE MIX', c);
    for (let i = 0; i < 100; i++) {
      const li = bounds.findIndex(b => i < b);
      body += `<rect class="pop" style="animation-delay:${i * 22}ms" x="${32 + (i % 10) * 26}" y="${88 + Math.floor(i / 10) * 26}" width="21" height="21" rx="5" fill="${li < 0 ? c.empty : langColors[li]}"/>`;
    }
    ls.forEach((l, i) => {
      const y = 116 + i * 44;
      body += `<rect x="330" y="${y - 15}" width="17" height="17" rx="4" fill="${langColors[i]}"/>` + T(358, y, l.name, 'body', 'style="font-size:17px"') + T(598, y, l.percent + '%', 'val', 'text-anchor="end" style="font-size:17px"');
    });
    body += sampleTag(598, 50);
    cards['languages-' + mode] = wrap(630, 372, body, c, '', 'Language mix: ' + ls.map(l => `${l.name} ${l.percent}%`).join(', '));
  }

  /* streak: contribution calendar */
  {
    const W = 1280, H = 344, days = d.calendar.slice(-371), first = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
    let body = title(40, 'CONTRIBUTION YEAR', c);
    days.forEach((day, i) => {
      const idx = i + first, col = Math.floor(idx / 7), row = idx % 7;
      body += `<rect class="cell" style="animation-delay:${col * 55}ms" x="${40 + col * 17}" y="${92 + row * 17}" width="14" height="14" rx="3" fill="${shade(day.contributionCount, c)}"/>`;
    });
    const ly = 92 + 7 * 17 + 28;
    body += T(40, ly + 4, 'LESS', 'small') + [c.empty, c.low, c.mid, c.high, c.max].map((f, i) => `<rect x="${96 + i * 20}" y="${ly - 10}" width="14" height="14" rx="3" fill="${f}"/>`).join('') + T(204, ly + 4, 'MORE', 'small');
    body += `<rect x="985" y="86" width="2" height="${H - 130}" fill="${c.border}"/>`;
    const st = [[d.contributions, 'CONTRIBUTIONS / LAST YEAR', false], [d.currentStreak + (d.currentStreak === 1 ? ' day' : ' days'), 'CURRENT STREAK', d.currentStreak > 0], [d.longestStreak + (d.longestStreak === 1 ? ' day' : ' days'), 'LONGEST STREAK', false]];
    st.forEach(([v, label, live], i) => {
      const y = 124 + i * 84;
      body += `<g class="rise" style="animation-delay:${i * 0.4}s">` + T(1015, y, String(v), 'num', live ? `style="fill:${c.high}"` : '') + T(1015, y + 26, label, 'small') + (live ? `<circle class="pulse acc" cx="${1015 + cw(label, 13) + 12}" cy="${y + 22}" r="5"/>` : '') + `</g>`;
    });
    body += sampleTag(1240, 50);
    cards['streak-' + mode] = wrap(W, H, body, c, '', `${d.contributions} contributions in the last year, current streak ${d.currentStreak} days, longest ${d.longestStreak} days`);
  }

  /* activity: weekly line chart that draws itself */
  {
    const W = 1280, H = 372, x0 = 96, x1 = 1230, yb = 282, yt = 100, n = weekly.length;
    const rawMax = Math.max(...weekly, 1), unit = rawMax <= 20 ? 1 : rawMax <= 60 ? 5 : rawMax <= 200 ? 10 : 25, top = Math.ceil(rawMax / (4 * unit)) * 4 * unit;
    const px = i => x0 + (i / (n - 1)) * (x1 - x0), py = v => yb - (v / top) * (yb - yt);
    const pts = weekly.map((v, i) => [px(i), py(v)]);
    const line = mono(pts), area = line + `L${x1},${yb}L${x0},${yb}Z`;
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    len = Math.ceil(len * 1.4 + 60);
    const extra = `.draw{stroke-dasharray:${len} ${len};animation:draw 12s ease-in-out infinite backwards}.fadein{animation:fadein 12s ease-in-out infinite backwards}
@keyframes draw{0%{stroke-dashoffset:${len}}32%,88%{stroke-dashoffset:0}98%,100%{stroke-dashoffset:${len}}}
@keyframes fadein{0%,12%{opacity:0}40%,88%{opacity:1}98%,100%{opacity:0}}`;
    let body = title(40, 'WEEKLY ACTIVITY', c);
    for (let g = 0; g <= 4; g++) {
      const y = yb - g * (yb - yt) / 4;
      body += `<rect x="${x0}" y="${y - 1}" width="${x1 - x0}" height="2" fill="${c.border}"/>` + T(x0 - 16, y + 5, String(Math.round(top * g / 4)), 'small', 'text-anchor="end"');
    }
    let lastM = '';
    weekStart.forEach((ds, i) => { const m = ds.slice(0, 7); if (m !== lastM) { const yr = lastM === '' || ds.slice(5, 7) === '01' ? " '" + ds.slice(2, 4) : ''; lastM = m; body += T(px(i), yb + 34, fmtDate(ds, { month: 'short' }).toUpperCase() + yr, 'small', 'text-anchor="middle"'); } });
    const pi = weekly.indexOf(rawMax), ppx = pts[pi][0], ppy = pts[pi][1], atEnd = ppx > x1 - 280;
    body += `<defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.high}" stop-opacity=".35"/><stop offset="1" stop-color="${c.high}" stop-opacity="0"/></linearGradient></defs>`;
    body += `<path class="fadein" d="${area}" fill="url(#ar)"/>`;
    body += `<path class="draw" d="${line}" fill="none" stroke="${c.high}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    body += `<circle class="pulse acc" cx="${ppx.toFixed(1)}" cy="${ppy.toFixed(1)}" r="9"/><circle cx="${ppx.toFixed(1)}" cy="${ppy.toFixed(1)}" r="4.5" fill="${c.bg}" stroke="${c.high}" stroke-width="2.5"/>`;
    body += T(atEnd ? ppx - 18 : ppx + 18, ppy + 5, `PEAK WEEK · ${rawMax}`, 'small', `text-anchor="${atEnd ? 'end' : 'start'}" style="font-size:14px;font-weight:800;fill:${c.high}"`);
    body += sampleTag(1240, 50);
    cards['activity-' + mode] = wrap(W, H, body, c, extra, `Weekly contributions over the last year, peak week ${rawMax}`);
  }

  /* weekday: animated bars */
  {
    const names = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], vals = [1, 2, 3, 4, 5, 6, 0].map(k => wk[k]), mx = Math.max(...vals, 1), best = vals.indexOf(mx);
    let body = title(32, 'WEEKDAY RHYTHM', c) + `<rect x="32" y="301" width="566" height="2" fill="${c.border}"/>`;
    vals.forEach((v, i) => {
      const x = 42 + i * 80, h = Math.max(4, Math.round(v / mx * 180)), y = 300 - h, hot = i === best;
      body += `<rect class="growy" style="animation-delay:${i * 140}ms" x="${x}" y="${y}" width="56" height="${h}" rx="10" fill="${hot ? c.high : c.mid}"/>` +
        T(x + 28, y - 10, String(v), 'small', `text-anchor="middle" style="font-size:14px;font-weight:800;fill:${hot ? c.max : c.muted}"`) +
        T(x + 28, 332, names[i], 'small', 'text-anchor="middle"');
    });
    body += sampleTag(598, 50);
    cards['weekday-' + mode] = wrap(630, 372, body, c, '', 'Contributions by weekday: ' + names.map((nm, i) => `${nm} ${vals[i]}`).join(', '));
  }

  /* consistency: animated ring */
  {
    const total = calDays.length, pct = Math.round(activeDays / total * 100), R = 92, cx = 150, cy = 222, C = 2 * Math.PI * R, arc = (C * activeDays / total).toFixed(1);
    const avg = activeDays ? (d.contributions / activeDays).toFixed(1) : '0', weekMax = Math.max(...weekly);
    const extra = `.ring{animation:ring 12s ease-in-out infinite backwards}@keyframes ring{0%{stroke-dasharray:0 ${C.toFixed(1)}}30%,88%{stroke-dasharray:${arc} ${C.toFixed(1)}}98%,100%{stroke-dasharray:0 ${C.toFixed(1)}}}`;
    let body = title(32, 'CONSISTENCY', c);
    body += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${c.empty}" stroke-width="22"/>`;
    body += `<circle class="ring" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${c.high}" stroke-width="22" stroke-dasharray="${arc} ${C.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    body += T(cx, cy + 14, pct + '%', 'num', 'text-anchor="middle"') + T(cx, cy + 42, 'ACTIVE DAYS', 'small', 'text-anchor="middle"');
    [['ACTIVE DAYS', `${activeDays} / ${total}`], ['BEST DAY', `${bestDay.contributionCount} · ${fmtDate(bestDay.date)}`], ['BEST WEEK', String(weekMax)], ['AVG / ACTIVE DAY', avg]].forEach(([l, v], i) => {
      const y = 126 + i * 62;
      body += `<g class="rise" style="animation-delay:${(i * 0.35).toFixed(2)}s">` + T(330, y, l, 'small') + T(330, y + 28, v, 'val') + `</g>`;
    });
    body += sampleTag(598, 50);
    cards['consistency-' + mode] = wrap(630, 372, body, c, extra, `Active on ${activeDays} of ${total} days (${pct}%)`);
  }

  /* projects: banner, one clickable card per project, matching buttons */
  {
    let body = title(40, 'SELECTED PROJECTS', c) + T(68, 92, 'Click a card for the live demo. Use the buttons for the source code or the live site.', 'small', 'style="font-size:15px"');
    body += T(1240, 84, String(cfg.projects.length).padStart(2, '0'), 'num', 'text-anchor="end"') + T(1240, 106, 'BUILDS', 'small', 'text-anchor="end"');
    body += `<rect class="grow acc" x="40" y="108" width="180" height="4" rx="2"/>`;
    cards['projects-' + mode] = wrap(1280, 124, body, c, '', 'Selected projects');

    const PW = 1000, PH = 146;
    cfg.projects.forEach((p, i) => {
      let g = `<rect class="growy acc" style="animation-delay:${i * 250}ms" x="18" y="28" width="6" height="${PH - 56}" rx="3"/>`;
      g += T(44, 90, String(i + 1).padStart(2, '0'), 'num', `style="font-size:48px;fill:${c.mid}"`);
      g += T(132, 46, p.name, 'h3', 'style="font-size:22px"');
      wrapText(p.description, 92).forEach((ln, k) => { g += T(132, 74 + k * 21, ln, 'desc'); });
      let tx = 132;
      p.tags.forEach(t => { const w = cw(t, 12) + 22; g += `<rect x="${tx}" y="110" width="${w}" height="24" rx="12" fill="${c.empty}" stroke="${c.border}"/>` + T(tx + w / 2, 126, t, 'tag', 'text-anchor="middle"'); tx += w + 8; });
      g += `<circle cx="${PW - 36 - cw(p.language, 12) - 14}" cy="122" r="5" fill="${LANG[p.language] || c.high}"/>` + T(PW - 36, 126, p.language, 'tag', 'text-anchor="end"');
      cards['project-' + i + '-' + mode] = wrap(PW, PH, `<g class="rise" style="animation-delay:${(i * 0.3).toFixed(1)}s">${g}</g>`, c, '', `${p.name}: ${p.description}`);
    });

    const BW = 147, BH = 146, cx = BW / 2;
    const arrow = (x, y, col) => `<g class="nudge"><path d="M${x} ${y + 16}L${x + 16} ${y}M${x + 3} ${y}H${x + 16}V${y + 13}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    const lab = (y, s, col, size = 16) => `<text x="${cx}" y="${y}" class="pill" text-anchor="middle" style="font-size:${size}px;letter-spacing:2px" fill="${col}">${esc(s)}</text>`;
    cards['btn-repo-' + mode] = wrap(BW, BH, arrow(cx - 8, 33, c.high) + lab(95, 'REPO', c.text) + T(cx, 117, 'SOURCE CODE', 'small', 'text-anchor="middle" style="font-size:11px"'), c, '', 'Open the source code');
    cards['btn-live-' + mode] = wrap(BW, BH, `<rect x="1" y="1" width="${BW - 2}" height="${BH - 2}" rx="22" fill="${c.high}"/>` + arrow(cx - 8, 33, '#fff') + `<circle class="pulse" cx="${cx - 30}" cy="91" r="4" fill="#fff"/>` + lab(96, 'LIVE', '#fff') + `<text x="${cx}" y="117" class="small" text-anchor="middle" style="font-size:11px;fill:#fff;opacity:.85">OPEN DEMO</text>`, c, '', 'Open the live demo');
    cards['btn-nolive-' + mode] = wrap(BW, BH, `<rect x="4" y="4" width="${BW - 8}" height="${BH - 8}" rx="19" fill="none" stroke="${c.border}" stroke-width="2" stroke-dasharray="6 6"/>` + lab(83, 'NO DEMO', c.muted, 14) + T(cx, 105, 'SOURCE ONLY', 'small', 'text-anchor="middle" style="font-size:11px"'), c, '', 'No live demo');
  }

  /* stat panels: repos, stars, PRs, followers */
  {
    const star = Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 9.5 : 23, a = (-90 + 36 * k) * Math.PI / 180; return (24 + r * Math.cos(a)).toFixed(1) + ',' + (24 + r * Math.sin(a)).toFixed(1); }).join(' ');
    const icons = {
      repos: [c.high, c.mid, c.low].map((f, k) => `<rect class="grow" style="animation-delay:${k * 220}ms;fill:${f}" x="0" y="${k * 17}" width="${48 - k * 6}" height="12" rx="5"/>`).join(''),
      stars: `<polygon class="pulse" points="${star}" fill="${c.high}"/><circle class="pop" cx="45" cy="6" r="2.6" fill="${c.mid}"/><circle class="pop" style="animation-delay:900ms" cx="4" cy="42" r="2.2" fill="${c.mid}"/>`,
      prs: `<path d="M8,34 C8,22 40,28 40,14" fill="none" stroke="${c.mid}" stroke-width="3"/><line x1="8" y1="14" x2="8" y2="34" stroke="${c.mid}" stroke-width="3"/><circle cx="8" cy="8" r="6" fill="${c.bg}" stroke="${c.high}" stroke-width="3"/><circle cx="8" cy="40" r="6" fill="${c.bg}" stroke="${c.high}" stroke-width="3"/><circle cx="40" cy="8" r="6" fill="${c.bg}" stroke="${c.high}" stroke-width="3"/><circle cx="8" cy="34" r="3.5" fill="${c.high}"><animateMotion dur="2.4s" repeatCount="indefinite" path="M0,0 C0,-12 32,-6 32,-20"/></circle>`,
      followers: `<g class="bob"><circle cx="16" cy="14" r="8" fill="${c.high}"/><path d="M2,46 Q2,26 16,26 Q30,26 30,46 Z" fill="${c.high}"/></g><g class="bob" style="animation-delay:600ms"><circle cx="36" cy="18" r="6" fill="${c.mid}"/><path d="M26,46 Q28,32 36,32 Q46,32 46,46 Z" fill="${c.mid}"/></g>`
    };
    [['repos', 'REPOSITORIES', 'PUBLIC', d.repos], ['stars', 'STARS', 'EARNED', d.stars], ['prs', 'PULL REQUESTS', 'OPENED', d.pullRequests], ['followers', 'FOLLOWERS', 'COMMUNITY', d.followers]].forEach(([k, label, sub, v], i) => {
      const body = T(28, 46, label, 'small', `style="font-weight:700;fill:${c.text}"`) + T(28, 66, sub, 'small') +
        `<g transform="translate(224,24)">${icons[k]}</g>` + T(28, 124, String(v ?? 0), 'num', 'style="font-size:54px"') +
        `<rect class="grow acc" style="animation-delay:${i * 200}ms" x="28" y="138" width="64" height="4" rx="2"/>`;
      cards['panel-' + k + '-' + mode] = wrap(300, 150, body, c, '', `${label}: ${v ?? 0}`);
    });
  }

  /* city: a skyline where each building is one day */
  {
    const W = 1280, H = 428, pitch = 19, bw = 14, ddx = 7, ddy = -5, x0 = 64, yBase = 262, rowStep = 12, maxH = 140;
    const mxd = Math.max(...calDays.map(x => x.contributionCount), 1), cols = Math.floor((calDays.length - 1 + calFirst) / 7) + 1;
    const hsh = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
    let body = title(40, 'CONTRIBUTION CITY', c) + T(1240, 50, 'ONE BUILDING = ONE DAY', 'small', 'text-anchor="end"');
    for (let k = 0; k < 14; k++) { const h = hsh(k + 1, 7); body += `<circle class="pop" style="animation-delay:${h % 3000}ms" cx="${480 + (h % 760)}" cy="${72 + ((h >> 8) % 70)}" r="${(1.5 + (h % 3) * 0.6).toFixed(1)}" fill="${c.mid}"/>`; }
    for (let j = 0; j < 7; j++) for (let i = 0; i < cols; i++) {
      const idx = i * 7 + j - calFirst; if (idx < 0 || idx >= calDays.length) continue;
      const n = calDays[idx].contributionCount, X = x0 + i * pitch, Y = yBase + j * rowStep;
      if (n === 0) { body += `<polygon points="${X},${Y} ${X + bw},${Y} ${X + bw + ddx},${Y + ddy} ${X + ddx},${Y + ddy}" fill="${c.empty}"/>`; continue; }
      const h = Math.round(8 + Math.sqrt(n / mxd) * (maxH - 8)), base = n < 3 ? c.mid : n < 15 ? c.high : c.max;
      let g = `<polygon points="${X},${Y} ${X + bw},${Y} ${X + bw},${Y - h} ${X},${Y - h}" fill="${base}"/>` +
        `<polygon points="${X},${Y - h} ${X + bw},${Y - h} ${X + bw + ddx},${Y - h + ddy} ${X + ddx},${Y - h + ddy}" fill="${mix(base, '#ffffff', 0.35)}"/>` +
        `<polygon points="${X + bw},${Y} ${X + bw + ddx},${Y + ddy} ${X + bw + ddx},${Y - h + ddy} ${X + bw},${Y - h}" fill="${mix(base, '#000000', 0.3)}"/>`;
      if (h >= 34) for (let wy = Y - 10; wy > Y - h + 6; wy -= 9) for (const wx of [X + 3, X + bw - 6]) g += `<rect class="win" style="animation-delay:${hsh(wx, wy) % 4000}ms" x="${wx}" y="${wy - 4}" width="3" height="4" rx=".6" fill="#FFF1B8"/>`;
      body += `<g class="bld" style="animation-delay:${i * 38 + j * 70}ms">${g}</g>`;
    }
    body += `<rect x="40" y="340" width="1200" height="8" rx="4" fill="${c.border}"/><rect x="40" y="352" width="1200" height="30" rx="10" fill="${c.empty}"/><line class="road" x1="52" y1="367" x2="1228" y2="367" stroke="${c.muted}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="14 12"/>`;
    const car = (y, col, cls, flip) => `<g class="${cls}"><g${flip ? ' transform="translate(26,0) scale(-1,1)"' : ''}><rect x="0" y="${y}" width="26" height="8" rx="3" fill="${col}"/><rect x="6" y="${y - 5}" width="12" height="6" rx="2" fill="${c.max}"/><circle cx="6" cy="${y + 8}" r="2.6" fill="${c.text}"/><circle cx="20" cy="${y + 8}" r="2.6" fill="${c.text}"/></g></g>`;
    body += car(356, c.high, 'car', false) + car(372, c.mid, 'car2', true);
    const px = 48, py = 66;
    body += `<rect x="${px}" y="${py}" width="380" height="142" rx="16" fill="${c.bg}" fill-opacity=".94" stroke="${c.border}" stroke-width="2"/>` + T(px + 20, py + 30, 'CITY STATS', 'small', 'style="letter-spacing:3px;font-weight:800;fill:' + c.high + '"');
    [['POPULATION', `${d.contributions} contributions`], ['TALLEST TOWER', `${bestDay.contributionCount} on ${fmtDate(bestDay.date)}`], ['LONGEST BOULEVARD', `${d.longestStreak} day${d.longestStreak === 1 ? '' : 's'} in a row`]].forEach(([l, v], k) => {
      body += T(px + 20, py + 62 + k * 30, l, 'small') + T(px + 360, py + 63 + k * 30, v, 'body', 'text-anchor="end" style="font-size:16px;font-weight:700"');
    });
    let lx = 40; [['LOT (NO COMMITS)', c.empty], ['LOW-RISE (1-2)', c.mid], ['MID-RISE (3-14)', c.high], ['TOWER (15+)', c.max]].forEach(([l, f]) => {
      body += `<rect x="${lx}" y="401" width="14" height="14" rx="3" fill="${f}"/>` + T(lx + 22, 412, l, 'small'); lx += 22 + cw(l, 13) + l.length + 30;
    });
    body += sampleTag(1240, 412);
    cards['city-' + mode] = wrap(W, H, body, c, '', `Contribution city: ${d.contributions} contributions, tallest tower ${bestDay.contributionCount}`);
  }

  /* fish: swims the calendar and eats only the empty days */
  {
    const W = 1280, H = 360, p = 21, cs = 17, T0 = 36, run = 0.96;
    const cols = Math.floor((calDays.length - 1 + calFirst) / 7) + 1, gx = Math.round((W - ((cols - 1) * p + cs)) / 2), gy = 104;
    const sweep = (cols - 1) * p, L = 7 * sweep + 6 * p;
    const sAt = (i, j) => j * (sweep + p) + (j % 2 === 0 ? i * p : (cols - 1 - i) * p);
    const frac = s => Math.min(run, Math.max(0, s / L) * run);
    let body = title(40, 'THE EMPTY-DAY FISH', c) + T(1240, 50, 'IT ONLY EATS DAYS WITH ZERO CONTRIBUTIONS', 'small', 'text-anchor="end"');
    let eaten = 0, spared = 0;
    for (let j = 0; j < 7; j++) for (let i = 0; i < cols; i++) {
      const idx = i * 7 + j - calFirst; if (idx < 0 || idx >= calDays.length) continue;
      const n = calDays[idx].contributionCount, x = gx + i * p, y = gy + j * p;
      if (n > 0) { spared++; body += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" rx="4" fill="${shade(n, c)}"/>`; continue; }
      eaten++;
      const a = Math.max(0.0005, frac(sAt(i, j) - 14));
      body += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" rx="4" fill="${c.empty}"><animate attributeName="opacity" dur="${T0}s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0;${a.toFixed(4)};${(a + 0.006).toFixed(4)};0.985;1"/></rect>`;
    }
    const tw = (cols - 1) * p + cs;
    body += `<rect x="${gx}" y="272" width="${tw}" height="6" rx="3" fill="${c.empty}"/><rect x="${gx}" y="272" width="0" height="6" rx="3" fill="${c.high}"><animate attributeName="width" dur="${T0}s" repeatCount="indefinite" values="0;${tw};${tw};0" keyTimes="0;${run};0.985;1"/></rect>`;
    [[52, 300], [74, 318], [1196, 302], [1220, 322], [1244, 296]].forEach(([bx, by], k) => { body += `<circle class="bub" style="animation-delay:${k * 1300}ms" cx="${bx}" cy="${by}" r="${3 + (k % 3)}" fill="none" stroke="${c.mid}" stroke-width="1.5"/>`; });
    let pth = 'M0,0'; for (let j = 0; j < 7; j++) { const tx = j % 2 === 0 ? sweep : 0; pth += ` L${tx},${j * p}`; if (j < 6) pth += ` L${tx},${(j + 1) * p}`; }
    const kts = [0], vals = ['1 1'];
    for (let j = 0; j < 6; j++) { kts.push(frac((j + 1) * (sweep + p) - p / 2).toFixed(4)); vals.push(j % 2 === 0 ? '-1 1' : '1 1'); }
    const pac = th => { const a = th * Math.PI / 180, x = (18 * Math.cos(a)).toFixed(2), y = (10 * Math.sin(a)).toFixed(2); return `M0,0 L${x},-${y} A18,10 0 1,0 ${x},${y} Z`; };
    const shapes = `<g><animateTransform attributeName="transform" type="rotate" values="-14 -14 0;14 -14 0;-14 -14 0" dur=".5s" repeatCount="indefinite"/><polygon points="-14,0 -29,-10 -26,0 -29,10" fill="${c.max}"/></g>` +
      `<path d="${pac(4)}" fill="${c.high}"><animate attributeName="d" dur=".5s" repeatCount="indefinite" values="${pac(4)};${pac(30)};${pac(4)}"/></path>` +
      `<ellipse cx="-3" cy="4" rx="9" ry="3" fill="#fff" opacity=".28"/><path d="M-5,-9 Q2,-19 9,-8 Z" fill="${c.max}"/>` +
      `<circle cx="7" cy="-4" r="3" fill="#fff"/><circle cx="8" cy="-4" r="1.5" fill="#140A0B"/>`;
    body += `<g transform="translate(${gx + cs / 2},${gy + cs / 2})"><animateMotion dur="${T0}s" repeatCount="indefinite" path="${pth}" keyPoints="0;1;1" keyTimes="0;${run};1" calcMode="linear"/>` +
      `<animate attributeName="opacity" dur="${T0}s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0;0.972;0.985;0.998;1"/>` +
      `<g><animateTransform attributeName="transform" type="scale" dur="${T0}s" repeatCount="indefinite" calcMode="discrete" values="${vals.join(';')}" keyTimes="${kts.join(';')}"/>${shapes}</g></g>`;
    body += T(gx, 322, String(eaten), 'num', `style="fill:${c.high}"`) + T(gx, 344, 'EMPTY DAYS EATEN', 'small');
    body += T(gx + 300, 322, String(spared), 'num') + T(gx + 300, 344, 'DAYS SPARED (HAVE COMMITS)', 'small');
    body += T(gx + tw, 322, 'ZERO = SNACK', 'val', 'text-anchor="end"') + T(gx + tw, 344, 'ANY COMMIT = SAFE', 'small', 'text-anchor="end"');
    body += sampleTag(1240, 76);
    cards['fish-' + mode] = wrap(W, H, body, c, '', `A fish eats the ${eaten} empty days and spares the ${spared} days with contributions`);
  }

  /* glass navigation pills and collapsible section bars */
  {
    const NW = 190, NH = 64, ic = c.high;
    const ico = {
      about: `<circle cx="12" cy="9" r="5"/><path d="M3,26 Q3,16 12,16 Q21,16 21,26 Z"/>`,
      stack: `<rect x="2" y="3" width="20" height="6" rx="2"/><rect x="5" y="12" width="20" height="6" rx="2"/><rect x="2" y="21" width="20" height="6" rx="2"/>`,
      stats: `<rect x="2" y="16" width="6" height="11" rx="2"/><rect x="11" y="8" width="6" height="19" rx="2"/><rect x="20" y="2" width="6" height="25" rx="2"/>`,
      play: `<polygon points="5,2 25,14 5,26"/>`,
      projects: `<rect x="2" y="2" width="11" height="11" rx="3"/><rect x="15" y="2" width="11" height="11" rx="3"/><rect x="2" y="15" width="11" height="11" rx="3"/><rect x="15" y="15" width="11" height="11" rx="3"/>`,
      contact: `<rect x="2" y="5" width="24" height="17" rx="3"/><path d="M3,7 L14,16 L25,7" fill="none" stroke="${c.g1}" stroke-width="2.5"/>`
    };
    [['about', 'ABOUT'], ['stack', 'STACK'], ['stats', 'STATS'], ['play', 'PLAYGROUND'], ['projects', 'PROJECTS'], ['contact', 'CONTACT']].forEach(([k, label]) => {
      cards['nav-' + k + '-' + mode] = wrap(NW, NH, `<g transform="translate(24,18)" fill="${ic}">${ico[k]}</g>` + `<text x="66" y="38" class="pill" style="font-size:14px;letter-spacing:2px" fill="${c.text}">${label}</text>`, c, '', 'Jump to ' + label);
    });
    [['stack', 'STACK', 'The tools I build with'], ['stats', 'STATS', 'Contributions, streaks and activity'], ['play', 'PLAYGROUND', 'A city and a fish, both made from my contribution data']].forEach(([k, label, sub]) => {
      const body = `<rect class="pulse acc" x="40" y="26" width="14" height="14"/>` + T(68, 40, label, 'title') + T(68, 62, sub, 'small') +
        T(1196, 46, 'TAP TO OPEN / CLOSE', 'small', 'text-anchor="end"') + `<g class="bob"><path d="M1212,40 L1224,52 L1236,40" fill="none" stroke="${c.high}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      cards['sec-' + k + '-' + mode] = wrap(1280, 80, body, c, '', label + ' section: tap to collapse or expand');
    });
  }

  /* footer: push progress bar */
  {
    const extra = `.fb{animation:fb 8s linear infinite backwards}.fm{animation:fm 8s linear infinite backwards}
@keyframes fb{0%,4%{opacity:0}10%,78%{opacity:1}90%,100%{opacity:0}}@keyframes fm{0%,40%{opacity:0}48%,78%{opacity:1}90%,100%{opacity:0}}`;
    let body = T(42, 58, '$', 'body', `style="fill:${c.high}"`) + T(70, 58, 'git push origin main', 'body');
    for (let i = 0; i < 40; i++) {
      body += `<rect x="${42 + i * 30}" y="86" width="24" height="22" rx="5" fill="${c.empty}"/><rect class="fb acc" style="animation-delay:${i * 70}ms" x="${42 + i * 30}" y="86" width="24" height="22" rx="5"/>`;
    }
    body += `<g class="fm">` + T(42, 148, '✓ Everything up-to-date', 'small', 'style="font-size:14px"') + `</g>` + T(1238, 148, 'Thanks for stopping by.', 'small', 'text-anchor="end" style="font-size:14px"');
    cards['footer-' + mode] = wrap(1280, 172, body, c, extra, 'Footer');
  }
}
for (const [name, svg] of Object.entries(cards)) await fs.writeFile(path.join(out, name + '.svg'), svg);

/* ---------- README ---------- */
const pic = (n, w = '100%', alt = n + ' card') => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${n}-light.svg" width="${w}"></picture>`;
const badge = (label, color, url) => `<a href="${url}"><img src="https://img.shields.io/badge/${encodeURIComponent(label)}-${color}?style=for-the-badge" alt="${label}"></a>`;
const pimg = (n, w, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${n}-dark.svg"><img alt="${esc(alt)}" src="profile/cards/${n}-light.svg" width="${w}"></picture>`;
const projectRows = cfg.projects.map((p, i) => {
  const repo = `https://github.com/${cfg.username}/${p.repo}`;
  return `<p align="center"><a href="${p.live || repo}">${pimg('project-' + i, '75%', `${p.name}: ${p.description}`)}</a>` +
    `<a href="${repo}">${pimg('btn-repo', '11%', 'Source code of ' + p.name)}</a>` +
    (p.live ? `<a href="${p.live}">${pimg('btn-live', '11%', 'Live demo of ' + p.name)}</a>` : pimg('btn-nolive', '11%', 'No live demo for ' + p.name)) + `</p>`;
}).join('\n');

const panelLinks = [['repos', `https://github.com/${cfg.username}?tab=repositories`, 'Public repositories'], ['stars', `https://github.com/${cfg.username}?tab=repositories&sort=stargazers`, 'Stars earned'], ['prs', `https://github.com/search?q=author%3A${cfg.username}&type=pullrequests`, 'Pull requests'], ['followers', `https://github.com/${cfg.username}?tab=followers`, 'Followers']];
const panelRow = `<p align="center">` + panelLinks.map(([n, u, a]) => `<a href="${u}">${pimg('panel-' + n, '24%', a)}</a>`).join('') + `</p>`;
const badgeRow = `${badge('Portfolio', 'E1141A', cfg.portfolio)} ${badge('GitHub', '1E0B0C', cfg.github)} ${badge('LinkedIn', '9A0B10', cfg.linkedin)}${cfg.scholar ? ' ' + badge('Scholar', 'C2570C', cfg.scholar) : ''} ${badge('Email', '7A5E5A', 'mailto:' + cfg.email)}`;
const navRow = `<p align="center">` + [['about', 'About'], ['stack', 'Stack'], ['stats', 'Stats'], ['play', 'Playground'], ['projects', 'Projects'], ['contact', 'Contact']].map(([k, l]) => `<a href="#${k}">${pimg('nav-' + k, '15%', 'Jump to ' + l)}</a>`).join('') + `</p>`;
const sec = (k, summaryImg, inner) => `<a name="${k}"></a>\n<details open>\n<summary>${summaryImg}</summary>\n\n${inner}\n\n</details>`;
const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json to customize. -->

<div align="center">

${pic('header', '100%', `${cfg.fullName}, ${cfg.role}`)}

${badgeRow}

</div>

${panelRow}

${navRow}

<a name="about"></a>

${pic('about', '100%', 'About me')}

${sec('stack', pimg('sec-stack', '100%', 'Stack section: tap to collapse or expand'), pic('stack', '100%', 'Tech stack: ' + cfg.stack.join(', ')))}

${sec('stats', pimg('sec-stats', '100%', 'Stats section: tap to collapse or expand'), `${pic('stats', '49%')} ${pic('languages', '49%')}\n\n${pic('streak')}\n\n${pic('activity', '100%', 'Weekly activity chart')}\n\n${pic('weekday', '49%', 'Contributions by weekday')} ${pic('consistency', '49%', 'Consistency ring')}`)}

${sec('play', pimg('sec-play', '100%', 'Playground section: tap to collapse or expand'), `${pic('city', '100%', 'Contribution city')}\n\n${pic('fish', '100%', 'The empty-day fish')}`)}

${sec('projects', pimg('projects', '100%', 'Selected projects: tap to collapse or expand'), projectRows)}

<a name="contact"></a>

<div align="center">

${badgeRow}

</div>

${pic('footer')}
`;
await fs.writeFile(path.join(dir, '..', 'README.md'), readme);
console.log('Generated light/dark SVG cards and README.md');
