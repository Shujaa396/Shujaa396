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
const LANG = { JavaScript: '#F1E05A', TypeScript: '#3178C6', Python: '#3572A5', Dart: '#00B4AB', HTML: '#E34C26', CSS: '#563D7C' };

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
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 10s cubic-bezier(.2,.8,.2,1) infinite backwards}
.blink{animation:blink 1.1s step-end infinite}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.2s ease-in-out infinite}
.spin{transform-box:fill-box;transform-origin:center;animation:spin 28s linear infinite}
.sheen{animation:sheen 10s ease-in-out infinite}
@keyframes pop{0%,100%{opacity:.18;transform:scale(.6)}40%,60%{opacity:1;transform:scale(1)}}
@keyframes cell{0%,100%{opacity:.28}35%,65%{opacity:1}}
@keyframes rise{0%{opacity:0;transform:translateY(14px)}8%,84%{opacity:1;transform:none}94%,100%{opacity:0;transform:translateY(-6px)}}
@keyframes grow{0%{transform:scaleX(0)}16%,84%{transform:scaleX(1)}96%,100%{transform:scaleX(0)}}
@keyframes blink{50%{opacity:0}}
@keyframes pulse{0%,100%{opacity:.35;transform:scale(.75)}50%{opacity:1;transform:scale(1)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes sheen{0%,58%{transform:translateX(-320px)}100%{transform:translateX(${w + 80}px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}.sheen{display:none}}
${extra}</style>`;

const wrap = (w, h, body, c, extra = '', alt = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}">` +
  css(c, w, extra) +
  `<defs><clipPath id="cl"><rect width="${w}" height="${h}" rx="22"/></clipPath><linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="${c.high}" stop-opacity="0"/><stop offset=".5" stop-color="${c.high}" stop-opacity=".12"/><stop offset="1" stop-color="${c.high}" stop-opacity="0"/></linearGradient></defs>` +
  `<rect class="bg" width="${w}" height="${h}" rx="22"/>` +
  `<g clip-path="url(#cl)"><rect class="sheen" x="0" y="0" width="260" height="${h}" fill="url(#sh)"/></g>` +
  body +
  `<rect class="bd" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="22"/></svg>`;

const title = (x, s, c) => `<rect class="pulse acc" x="${x}" y="35" width="14" height="14"/>` + T(x + 28, 50, s, 'title');
const shade = (n, c) => n === 0 ? c.empty : n < 3 ? c.low : n < 7 ? c.mid : n < 15 ? c.high : c.max;
const sampleTag = (x, y) => d.sample ? T(x, y, 'SAMPLE DATA', 'small', 'text-anchor="end"') : '';

/* ---------- cards ---------- */
const cards = {};
for (const mode of ['light', 'dark']) {
  const c = cfg.colors[mode];
  const langColors = [c.max, c.high, c.mid, c.low, c.muted, c.border];

  /* header: avatar, typed name, rotating roles, wave grid */
  {
    const W = 1280, H = 420, nx = 300, ny = 214, n = cfg.fullName.length, nw = cw(cfg.fullName, 56);
    const R = cfg.roles, N = R.length, per = 3.2, hi = Math.max(1, 100 / N - 6).toFixed(2), end = (100 / N - 1).toFixed(2);
    const extra = `
.cover{animation:type 2.2s steps(${n}) .5s both}
.cur{animation:cursor 2.2s steps(${n}) .5s both,blink 1s step-end 2.7s infinite}
@keyframes type{to{transform:translateX(${nw}px)}}
@keyframes cursor{to{transform:translateX(${nw}px)}}
.role{font-size:24px;font-weight:700;fill:${c.high};animation:role ${(N * per).toFixed(1)}s ease-out infinite backwards}
@keyframes role{0%{opacity:0;transform:translateY(10px)}6%,${hi}%{opacity:1;transform:none}${end}%,100%{opacity:0;transform:translateY(-8px)}}
@media(prefers-reduced-motion:reduce){.cover,.cur,.sheen{display:none}.role{opacity:0}.role.r0{opacity:1}}`;
    let body = T(nx, 132, '$ whoami', 'small', 'style="font-size:17px"');
    body += T(nx, ny, cfg.fullName, 'big');
    body += `<rect class="cover" x="${nx}" y="${ny - 52}" width="${nw + 14}" height="70" fill="${c.bg}"/>`;
    body += `<rect class="cur acc" x="${nx}" y="${ny - 50}" width="4" height="62"/>`;
    body += R.map((r, i) => T(nx, 268, r, i === 0 ? 'role r0' : 'role', `style="animation-delay:${(i * per).toFixed(1)}s"`)).join('');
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
    let body = title(40, 'TOOLCHAIN / STACK', c) + `<g class="m1">${r1.g}</g><g class="m2">${r2.g}</g>`;
    body += `<defs><linearGradient id="fl" x1="0" x2="1"><stop offset="0" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bg}" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="fr" x1="1" x2="0"><stop offset="0" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bg}" stop-opacity="0"/></linearGradient></defs>` +
      `<rect x="2" y="80" width="120" height="150" fill="url(#fl)"/><rect x="${W - 122}" y="80" width="120" height="150" fill="url(#fr)"/>`;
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

  /* projects */
  {
    const W = 1280, P = cfg.projects, pw = 590, ph = 150, rows = Math.ceil(P.length / 2), H = 92 + rows * (ph + 20) + 2;
    let body = title(40, 'SELECTED PROJECTS', c);
    P.forEach((p, i) => {
      const x = 40 + (i % 2) * (pw + 20), y = 88 + Math.floor(i / 2) * (ph + 20);
      let g = `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" rx="16" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>` +
        `<rect class="grow acc" style="animation-delay:${i * 300}ms" x="${x + 22}" y="${y}" width="84" height="4" rx="2"/>` +
        T(x + 22, y + 40, p.name, 'h3');
      if (p.live) g += `<rect x="${x + pw - 88}" y="${y + 20}" width="66" height="24" rx="12" fill="${c.high}"/><circle class="pulse" cx="${x + pw - 74}" cy="${y + 32}" r="3.5" fill="#fff"/>` + T(x + pw - 65, y + 36, 'LIVE', 'tag', 'style="fill:#fff;font-size:11px;font-weight:800;letter-spacing:1px"');
      wrapText(p.description, 62).forEach((ln, k) => { g += T(x + 22, y + 68 + k * 21, ln, 'desc'); });
      let tx = x + 22;
      p.tags.forEach(t => { const w = cw(t, 12) + 22; g += `<rect x="${tx}" y="${y + ph - 40}" width="${w}" height="24" rx="12" fill="${c.empty}" stroke="${c.border}"/>` + T(tx + w / 2, y + ph - 24, t, 'tag', 'text-anchor="middle"'); tx += w + 8; });
      g += `<circle cx="${x + pw - 22 - cw(p.language, 12) - 14}" cy="${y + ph - 28}" r="5" fill="${LANG[p.language] || c.high}"/>` + T(x + pw - 22, y + ph - 24, p.language, 'tag', 'text-anchor="end"');
      body += `<g class="rise" style="animation-delay:${(i * 0.3).toFixed(1)}s">${g}</g>`;
    });
    cards['projects-' + mode] = wrap(W, H, body, c, '', 'Selected projects: ' + P.map(p => p.name).join(', '));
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
const table = '| Project | Stack | Links |\n|:--|:--|:--|\n' + cfg.projects.map(p =>
  `| **${esc(p.name)}** | ${p.tags.map(esc).join(' · ')} | [Repo](https://github.com/${cfg.username}/${p.repo})${p.live ? ` · [Live ↗](${p.live})` : ''} |`).join('\n');

const readme = `<!-- Generated by profile/render.mjs. Edit profile/config.json to customize. -->

<div align="center">

${pic('header', '100%', `${cfg.fullName}, ${cfg.role}`)}

${badge('Portfolio', 'E1141A', cfg.portfolio)} ${badge('GitHub', '1E0B0C', cfg.github)} ${badge('LinkedIn', '9A0B10', cfg.linkedin)} ${badge('Email', '7A5E5A', 'mailto:' + cfg.email)}

</div>

${pic('about', '100%', 'About me')}

${pic('stack', '100%', 'Tech stack: ' + cfg.stack.join(', '))}

${pic('stats', '49%')} ${pic('languages', '49%')}

${pic('streak')}

${pic('projects')}

${table}

${pic('footer')}
`;
await fs.writeFile(path.join(dir, '..', 'README.md'), readme);
console.log('Generated light/dark SVG cards and README.md');
