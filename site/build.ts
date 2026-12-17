#!/usr/bin/env node
// Builds the web page into site/dist/. It only gathers: the page is plain
// HTML/CSS/JS in src/ (edit it there); this script joins the sections, repeats
// the blocks for every MCP in mcps/ and fills in {{data}} from the code.
// Run: node site/build.ts
//
// In src/*.html:
//   <!-- include sections/x.html -->  the file, in place
//   {{name}}                          a value, HTML-escaped
//   {{{name}}}                        HTML built from blocks/, as is

import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { Provider, ToolDefinition } from '@mpm/core/contracts/provider.contract.ts';

import { MCP_PAGES } from './content.ts';

const root = join(import.meta.dirname, '..');
const src = join(import.meta.dirname, 'src');
const out = join(import.meta.dirname, 'dist');
const repo = 'https://github.com/erp-project-dev/Music-Production-Toolkit-MCP';

/** Order of the tabs: the DAW, the band, then the rest. */
const ORDER = ['studio-pro', 'drummer', 'bassist', 'keyboardist', 'guitarist', 'vocalist', 'lyricist', 'suno', 'audio-analysis'];

const KIND_LABEL: Record<Provider['kind'], string> = { daw: 'DAW', musician: 'Musician', analyzer: 'Analyzer', prompt: 'Prompt' };

type Data = Record<string, string | number>;

interface Mcp {
  folder: string;
  provider: Provider;
  tools: ToolDefinition[];
}

const read = (file: string) => readFileSync(join(src, file), 'utf8');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Fills a template; a name it does not know is an error, never an empty gap. */
function fill(template: string, data: Data, file: string): string {
  const value = (name: string) => {
    const v = data[name];
    if (v === undefined) throw new Error(`${file}: no value for {{${name}}}`);
    return String(v);
  };
  return template
    .replace(/<!-- include (\S+) -->\n?/g, (_, path: string) => fill(read(path), data, path))
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, name: string) => value(name))
    .replace(/\{\{(\w+)\}\}/g, (_, name: string) => esc(value(name)));
}

const block = (name: string, data: Data) => fill(read(`blocks/${name}.html`), data, `blocks/${name}.html`);

const isProvider = (v: unknown): v is Provider => typeof v === 'object' && v !== null && 'id' in v && 'tools' in v;

async function loadMcps(): Promise<Mcp[]> {
  const mcps = await Promise.all(
    readdirSync(join(root, 'mcps')).map(async (folder) => {
      const mod: Record<string, unknown> = await import(pathToFileURL(join(root, 'mcps', folder, 'index.ts')).href);
      const provider = Object.values(mod)
        .flatMap((v) => (typeof v === 'function' ? [v()] : []))
        .find(isProvider);
      if (!provider) throw new Error(`mcps/${folder}/index.ts exports no Provider factory`);
      return { folder, provider, tools: provider.tools() };
    }),
  );
  const rank = (folder: string) => (ORDER.includes(folder) ? ORDER.indexOf(folder) : ORDER.length);
  return mcps.sort((a, b) => rank(a.folder) - rank(b.folder));
}

/** "Drummer: reference grooves" → "Reference grooves". */
function toolTitle(t: ToolDefinition): string {
  const plain = t.title.replace(/^[^:]+:\s*/, '');
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

function mcpBlocks({ folder, provider: p, tools }: Mcp): { tab: string; panel: string } {
  const page = MCP_PAGES[p.id];
  if (!page) throw new Error(`site/content.ts has no entry for "${p.id}" (mcps/${folder})`);
  const common = { repo, folder, kind: p.kind, name: p.name, toolCount: tools.length };
  return {
    tab: block('tab', common),
    panel: block('mcp', {
      ...common,
      kindLabel: KIND_LABEL[p.kind],
      version: p.version,
      tagline: page.tagline,
      examples: page.examples.map((text) => block('example', { text })).join(''),
      tools: tools
        .map((t) =>
          block('tool', {
            name: t.name,
            title: toolTitle(t),
            description: t.description,
            access: t.mutates ? 'writes' : 'reads',
            accessLabel: t.mutates ? 'writes' : 'read-only',
          }),
        )
        .join(''),
    }),
  };
}

const mcps = await loadMcps();
const blocks = mcps.map(mcpBlocks);
const version = (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }).version;

mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, 'index.html'),
  fill(
    read('index.html'),
    {
      repo,
      version,
      mcpCount: mcps.length,
      toolCount: mcps.reduce((n, m) => n + m.tools.length, 0),
      tabs: blocks.map((b) => b.tab).join(''),
      mcps: blocks.map((b) => b.panel).join(''),
    },
    'index.html',
  ),
);
for (const file of ['styles.css', 'script.js']) copyFileSync(join(src, file), join(out, file));
copyFileSync(join(root, '.github', 'assets', 'logo.png'), join(out, 'logo.png'));
console.log('site/dist/ written');
