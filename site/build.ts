#!/usr/bin/env node
// Builds the project's web page (site/dist/index.html) from the code: every MCP
// in mcps/, its version, summary and tools. Only the hand-written text comes
// from content.ts. Run: node site/build.ts

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Provider, ToolDefinition } from '@mpm/core/contracts/provider.contract.ts';

import { FLOW, MCP_PAGES } from './content.ts';

const root = join(import.meta.dirname, '..');
const repo = 'https://github.com/erp-project-dev/Music-Production-Toolkit-MCP';

const isProvider = (v: unknown): v is Provider => typeof v === 'object' && v !== null && 'id' in v && 'tools' in v;

interface Mcp {
  folder: string;
  provider: Provider;
  tools: ToolDefinition[];
}

async function loadMcps(): Promise<Mcp[]> {
  const folders = readdirSync(join(root, 'mcps'));
  return Promise.all(
    folders.map(async (folder) => {
      const mod: Record<string, unknown> = await import(pathToFileURL(join(root, 'mcps', folder, 'index.ts')).href);
      const provider = Object.values(mod)
        .flatMap((v) => (typeof v === 'function' ? [v()] : []))
        .find(isProvider);
      if (!provider) throw new Error(`mcps/${folder}/index.ts exports no Provider factory`);
      return { folder, provider, tools: provider.tools() };
    }),
  );
}

/** Band order on the page: DAW, the band, then the rest. */
const ORDER = ['studio-pro', 'drummer', 'bassist', 'keyboardist', 'guitarist', 'vocalist', 'lyricist', 'suno', 'audio-analysis'];
const rank = (folder: string) => (ORDER.includes(folder) ? ORDER.indexOf(folder) : ORDER.length);

const KIND_LABEL: Record<Provider['kind'], string> = {
  daw: 'DAW',
  musician: 'Musician',
  analyzer: 'Analyzer',
  prompt: 'Prompt',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Drummer: reference grooves" → "Reference grooves". */
const toolTitle = (t: ToolDefinition) => {
  const plain = t.title.replace(/^[^:]+:\s*/, '');
  return plain.charAt(0).toUpperCase() + plain.slice(1);
};

function mcpCard({ folder, provider: p, tools }: Mcp): string {
  const page = MCP_PAGES[p.id];
  if (!page) throw new Error(`site/content.ts has no entry for "${p.id}" (mcps/${folder})`);
  const toolRows = tools
    .map(
      (t) => `
        <li>
          <details>
            <summary><code>${esc(t.name)}</code><span>${esc(toolTitle(t))}</span><em class="${t.mutates ? 'writes' : 'reads'}">${t.mutates ? 'writes' : 'read-only'}</em></summary>
            <p>${esc(t.description)}</p>
          </details>
        </li>`,
    )
    .join('');
  const examples = page.examples.map((e) => `<li>${esc(e)}</li>`).join('');
  return `
    <article class="mcp" id="${esc(folder)}" role="tabpanel" aria-labelledby="tab-${esc(folder)}" tabindex="0">
      <div class="side">
      <header>
        <span class="kind kind-${p.kind}">${KIND_LABEL[p.kind]}</span>
        <h3>${esc(p.name)}</h3>
        <span class="ver">v${esc(p.version)}</span>
        <a class="more" href="${repo}/tree/main/mcps/${esc(folder)}">README →</a>
      </header>
      <p class="tagline">${esc(page.tagline)}</p>
      <h4>Ask it</h4>
      <ul class="examples">${examples}</ul>
      </div>
      <div>
      <h4>${tools.length} tools</h4>
      <ul class="tools">${toolRows}</ul>
      </div>
    </article>`;
}

/** A tiny piano roll for the hero, drawn from fixed notes. */
function pianoRoll(): string {
  const notes: [number, number, number][] = [
    [0, 9, 3],
    [4, 7, 2],
    [6, 5, 2],
    [8, 9, 4],
    [12, 4, 2],
    [14, 6, 2],
    [16, 2, 4],
    [20, 7, 2],
    [22, 9, 2],
    [24, 5, 4],
    [28, 3, 2],
    [30, 6, 6],
    [36, 8, 3],
    [39, 4, 3],
  ];
  const rects = notes
    .map(([x, y, w], i) => `<rect x="${x * 10 + 1}" y="${y * 10 + 1}" width="${w * 10 - 2}" height="8" rx="2" style="--i:${i}"/>`)
    .join('');
  return `<svg class="roll" viewBox="0 0 420 120" aria-hidden="true">${rects}</svg>`;
}

function page(mcps: Mcp[]): string {
  const sorted = [...mcps].sort((a, b) => rank(a.folder) - rank(b.folder));
  const version = (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }).version;
  const toolCount = mcps.reduce((n, m) => n + m.tools.length, 0);
  const flow = FLOW.map((s, i) => `<li><b>${i + 1}</b><h4>${esc(s.who)}</h4><p>${esc(s.what)}</p></li>`).join('');
  const tabs = sorted
    .map(
      (m, i) =>
        `<button role="tab" id="tab-${esc(m.folder)}" aria-controls="${esc(m.folder)}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" class="track k-${m.provider.kind}"><span class="name">${esc(m.provider.name)}</span><span class="meta" aria-label="${m.tools.length} tools">${m.tools.length}</span></button>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Music Production Toolkit — MCPs for your DAW and your AI</title>
<meta name="description" content="A band of MCP servers for Claude, Codex and any MCP client: a drummer, a bassist, a keyboardist, a guitarist, a vocalist, a lyricist, and Fender Studio Pro.">
<link rel="icon" href="logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
:root {
  --bg: #111111; --panel: #1c1c1c; --line: #2c2a27; --text: #fffaf1; --muted: #ded8ce99;
  --red: #e74c3e; --gold: #f4c04f; --blue: #5ab8ec; --green: #2f9e62;
  --sans: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, monospace;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.7 var(--sans); }
a { color: inherit; }
code { font-family: var(--mono); font-size: .85em; }
.wrap { max-width: 1200px; margin: 0 auto; padding: 0 40px; }

nav.top { position: sticky; top: 0; z-index: 5; background: #111111e6; backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
nav.top .wrap { display: flex; align-items: center; gap: 24px; height: 60px; }
nav.top .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; text-decoration: none; }
nav.top .brand img { width: 28px; height: 28px; border-radius: 6px; }
nav.top .links { margin-left: auto; display: flex; gap: 20px; font-size: 14px; }
nav.top .links a { text-decoration: none; color: var(--muted); }
nav.top .links a:hover { color: var(--text); }

.hero { padding: 140px 40px 120px; display: grid; grid-template-columns: 1.25fr .75fr; gap: 72px; align-items: center; }
.eyebrow { font: 600 12px/1 var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--gold); }
h1 { font-size: clamp(40px, 6vw, 68px); line-height: 1.02; letter-spacing: -.03em; margin: 18px 0 20px; font-weight: 800; }
h1 span { color: var(--red); }
.lead { font-size: 19px; color: var(--muted); max-width: 34em; margin: 0 0 32px; }
.cta { display: flex; gap: 12px; flex-wrap: wrap; }
.btn { display: inline-block; padding: 13px 22px; border-radius: 999px; font-weight: 600; text-decoration: none; border: 1px solid var(--line); }
.btn.primary { background: var(--red); border-color: var(--red); }
.btn:hover { filter: brightness(1.12); }
.stats { display: flex; gap: 48px; margin-top: 56px; font-size: 14px; color: var(--muted); }
.stats b { display: block; font-size: 24px; color: var(--text); }

.roll { width: 100%; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 14px;
  background-image: repeating-linear-gradient(0deg, transparent 0 9px, #ffffff08 9px 10px), repeating-linear-gradient(90deg, transparent 0 39px, #ffffff10 39px 40px); }
.roll rect { fill: var(--red); animation: note .5s ease both; animation-delay: calc(var(--i) * 90ms); }
.roll rect:nth-child(3n) { fill: var(--gold); }
@keyframes note { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .roll rect { animation: none; } }

section { padding: 128px 0; border-top: 1px solid var(--line); }
h2 { font-size: clamp(28px, 4vw, 40px); letter-spacing: -.02em; margin: 0 0 12px; }
.sub { color: var(--muted); margin: 0 0 64px; max-width: 40em; }

.flow { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 28px; counter-reset: s; }
.flow li { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 32px 28px; position: relative; }
.flow li:not(:last-child)::after { content: '→'; position: absolute; right: -20px; top: 34px; color: var(--gold); z-index: 1; }
.flow b { font: 600 12px var(--mono); color: var(--gold); }
.flow h4 { margin: 6px 0 8px; font-size: 18px; }
.flow p { margin: 0; color: var(--muted); font-size: 15px; }

.band { display: grid; gap: 24px; }
.tracks { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--line); }
.track { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: baseline; gap: 8px; flex: none; padding: 12px 14px 14px; border-radius: 10px 10px 0 0; position: relative; }
.track::before { content: ''; position: absolute; left: 12px; right: 12px; bottom: -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--k); opacity: 0; transition: opacity .2s; }
.track .name { font-weight: 600; font-size: 15px; color: var(--muted); transition: color .2s; }
.track .meta { font: 11px var(--mono); color: #ded8ce66; }
.track:hover .name { color: var(--text); }
.track:hover::before { opacity: .4; }
.track[aria-selected="true"] { background: var(--panel); }
.track[aria-selected="true"]::before { opacity: 1; }
.track[aria-selected="true"] .name { color: var(--text); }
.track:focus-visible, .mcp:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.k-daw { --k: var(--red); } .k-musician { --k: var(--gold); } .k-analyzer { --k: var(--blue); } .k-prompt { --k: #5fd18f; }
.hero > *, .band > *, .mcp > *, .flow > li { min-width: 0; }
.js .mcp[hidden] { display: none; }
.js .mcp { animation: show .25s ease; }
@keyframes show { from { opacity: 0; transform: translateY(4px); } }
.panels { display: grid; gap: 28px; }
.grid { display: grid; gap: 28px; }
.mcp { background: var(--panel); border: 1px solid var(--line); border-radius: 20px; padding: 44px; display: grid; gap: 40px; scroll-margin-top: 80px; }
.mcp .side { display: flex; flex-direction: column; }
.mcp .tools { margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 40px; }
.mcp header { display: flex; align-items: center; gap: 10px; }
.mcp h3 { margin: 0; font-size: 22px; }
.ver { margin-left: auto; margin-right: 16px; font: 12px var(--mono); color: var(--muted); }
.kind { font: 600 11px/1 var(--mono); text-transform: uppercase; letter-spacing: .08em; padding: 5px 8px; border-radius: 6px; }
.kind-daw { background: #e74c3e26; color: var(--red); }
.kind-musician { background: #f4c04f22; color: var(--gold); }
.kind-analyzer { background: #5ab8ec22; color: var(--blue); }
.kind-prompt { background: #2f9e6226; color: #5fd18f; }
.tagline { margin: 16px 0 32px; font-size: 18px; }
.mcp h4 { font: 600 11px var(--mono); text-transform: uppercase; letter-spacing: .12em; color: var(--muted); margin: 0 0 14px; }
.examples { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
.examples li { font-size: 14.5px; padding: 12px 16px; border-left: 2px solid var(--red); background: #ffffff06; border-radius: 0 8px 8px 0; }
.examples li::before { content: '“'; color: var(--red); }
.examples li::after { content: '”'; color: var(--red); }
.tools { list-style: none; padding: 0; margin: 0 0 32px; }
.tools li { border-top: 1px solid var(--line); }
.tools summary { cursor: pointer; display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: center; padding: 14px 0; font-size: 14px; list-style: none; }
.tools summary::-webkit-details-marker { display: none; }
.tools summary code { color: var(--gold); }
.tools summary span { color: var(--muted); grid-column: 1 / -1; grid-row: 2; font-size: 13.5px; }
.tools summary em { font: normal 11px var(--mono); padding: 2px 7px; border-radius: 5px; white-space: nowrap; }
.tools em.reads { color: var(--muted); border: 1px solid var(--line); }
.tools em.writes { color: var(--red); border: 1px solid #e74c3e55; }
.tools details p { margin: 0 0 16px; font-size: 13.5px; color: var(--muted); }
.more { font-size: 14px; font-weight: 600; color: var(--red); text-decoration: none; }

.prompt { display: flex; gap: 24px; align-items: flex-start; background: #0a0a0a; border: 1px solid var(--line); border-left: 3px solid var(--red); border-radius: 16px; padding: 28px 28px 28px 32px; max-width: 860px; }
.prompt p { margin: 0; flex: 1; font: 15px/1.8 var(--mono); }
.prompt mark { background: #f4c04f22; color: var(--gold); padding: 1px 4px; border-radius: 4px; }
.copy { font: 600 14px var(--sans); color: var(--text); background: var(--red); border: 0; border-radius: 999px; padding: 10px 20px; cursor: pointer; flex: none; }
.copy:hover { filter: brightness(1.12); }
.copy:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.note { color: var(--muted); font-size: 15px; margin: 24px 0 0; max-width: 860px; }
.note a { color: var(--text); }
.rules { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; list-style: none; padding: 0; margin: 0; }
.rules li { padding: 32px 28px; border: 1px solid var(--line); border-radius: 14px; }
.rules h4 { margin: 0 0 6px; }
.rules p { margin: 0; color: var(--muted); font-size: 15px; }

footer { border-top: 1px solid var(--line); padding: 56px 0 80px; color: var(--muted); font-size: 14px; }
footer .wrap { display: flex; gap: 24px 48px; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; }
footer p { margin: 0; }
footer b { color: var(--text); }
footer .fine { margin-top: 6px; font-size: 13px; color: #ded8ce66; }
footer a { color: var(--text); text-decoration: none; }
footer a:hover { color: var(--red); }
footer .release { display: flex; gap: 20px; font: 13px var(--mono); }

@media (max-width: 1100px) { .mcp .tools { grid-template-columns: 1fr 1fr; } }
@media (max-width: 860px) {
  .wrap { padding: 0 22px; }
  .hero { grid-template-columns: 1fr; padding: 72px 22px; gap: 48px; }
  section { padding: 80px 0; }
  .mcp { padding: 26px; gap: 28px; }
  .mcp .tools { grid-template-columns: 1fr; }
  .tracks { margin: 0 -22px; padding: 0 22px; }
  .flow, .rules { grid-template-columns: 1fr; }
  .prompt { flex-direction: column; padding: 22px; }
  .flow li:not(:last-child)::after { content: '↓'; right: 22px; top: auto; bottom: -18px; }
  nav.top .links { display: none; }
}
</style>
</head>
<body>
<nav class="top"><div class="wrap">
  <a class="brand" href="#"><img src="logo.png" alt="">Music Production Toolkit</a>
  <div class="links"><a href="#how">How it works</a><a href="#band">The band</a><a href="#install">Install</a><a href="${repo}">GitHub</a></div>
</div></nav>

<header class="wrap hero">
  <div>
    <div class="eyebrow">MCP servers · v${esc(version)} · beta</div>
    <h1>Your AI, <span>a whole band</span> in your DAW.</h1>
    <p class="lead">A drummer, a bassist, a keyboardist, a guitarist, a vocalist and a lyricist that compose real, playable MIDI, and a bridge that writes it straight into Fender Studio Pro. For Claude, Codex and any MCP client.</p>
    <div class="cta"><a class="btn primary" href="#install">Install</a><a class="btn" href="${repo}">View on GitHub</a></div>
    <div class="stats"><div><b>${mcps.length}</b>MCPs</div><div><b>${toolCount}</b>tools</div><div><b>Claude · Codex</b>or any MCP client</div></div>
  </div>
  ${pianoRoll()}
</header>

<section id="how"><div class="wrap">
  <h2>How it works</h2>
  <p class="sub">Each MCP is one player with its own job. They never talk to each other: your AI passes the notes from one to the next, and asks you before anything touches your song.</p>
  <ol class="flow">${flow}</ol>
</div></section>

<section id="band"><div class="wrap">
  <h2>The band</h2>
  <p class="sub">Install only the ones you need. Pick a player to see what to ask it and every tool it has. Open a tool to read exactly what it tells the AI.</p>
  <div class="band">
    <div class="tracks" role="tablist" aria-label="MCPs" aria-orientation="horizontal">${tabs}</div>
    <div class="panels">${sorted.map(mcpCard).join('')}</div>
  </div>
</div></section>

<section><div class="wrap">
  <h2>Built to be trusted with your songs</h2>
  <p class="sub">The guards are in the code, not in a prompt.</p>
  <ul class="rules">
    <li><h4>Never overwrites</h4><p>MIDI edits go to a new file, after a backup. Your originals stay as they were.</p></li>
    <li><h4>Confirmed or not done</h4><p>A change in the DAW is only reported as done when Studio Pro confirms it.</p></li>
    <li><h4>Asks, doesn't assume</h4><p>Which plugin, which tuning, which singer: tools take no defaults for what you must decide.</p></li>
  </ul>
</div></section>

<section id="install"><div class="wrap">
  <h2>Install</h2>
  <p class="sub">Paste this into Claude or Codex and name the players you want. Your AI clones the repository, runs the installer and registers each MCP, showing you every step before it runs it.</p>
  <div class="prompt">
    <p id="install-prompt">Install the Music Production Toolkit MCPs from ${repo}, following the “For AI agents” steps in its README. I want: <mark>drummer, bassist</mark>.</p>
    <button type="button" class="copy" data-copy="install-prompt">Copy</button>
  </div>
  <p class="note">Needs macOS and Git. The installer brings its own Node and Python into the repository, so your own setup is never touched. Rather do it by hand? <a href="${repo}#install">Steps in the README</a>.</p>
</div></section>

<footer><div class="wrap">
  <div class="credits">
    <p>Created by <b>Eduardo Rodríguez</b>, guitarist of <b>ERP Project</b> · <a href="https://www.instagram.com/erpprojectofficial">Instagram</a> · <a href="https://www.youtube.com/@ERPProject">YouTube</a></p>
    <p class="fine">MIT license. Not affiliated with Fender, PreSonus or Toontrack.</p>
  </div>
  <div class="release">
    <a href="${repo}/blob/main/CHANGELOG.md">v${esc(version)} · beta</a>
    <a href="${repo}">GitHub</a>
  </div>
</div></footer>
<script>
document.documentElement.classList.add('js');
const tabs = [...document.querySelectorAll('[role=tab]')];
const select = (tab, focus) => {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) tab.focus();
};
for (const t of tabs) {
  t.addEventListener('click', () => { select(t); history.replaceState(null, '', '#' + t.getAttribute('aria-controls')); });
  t.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(t);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(tabs[(to + tabs.length) % tabs.length], true);
  });
}
for (const b of document.querySelectorAll('[data-copy]')) {
  b.addEventListener('click', async () => {
    await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent);
    b.textContent = 'Copied';
    setTimeout(() => { b.textContent = 'Copy'; }, 1600);
  });
}
const fromHash = tabs.find((t) => '#' + t.getAttribute('aria-controls') === location.hash);
select(fromHash ?? tabs[0]);
if (fromHash) document.getElementById('band').scrollIntoView();
</script>
</body>
</html>
`;
}

const out = join(root, 'site', 'dist');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), page(await loadMcps()));
writeFileSync(join(out, 'logo.png'), readFileSync(join(root, '.github', 'assets', 'logo.png')));
console.log(`site/dist/index.html written`);
