---
name: new-mcp
description: Scaffold a new MCP for music-production-mcp under mcps/<name>/ (a DAW, an analyzer or a musician of the band), with the Provider contract, its docs, CHANGELOG and a first tool. Use when the user asks to add/support a new DAW, plugin, instrument or MCP (e.g. Logic Pro, a guitarist, a percussionist). A new drum or bass plugin is not a new MCP: it is a map or range in the drummer/bassist.
---

# Adding an MCP

An MCP is one DAW, analyzer or musician (one player of the band), installed on its own. The contract is
`Provider` in `core/contracts/provider.contract.ts`;
`core/__tests__/contract.test.ts` finds every MCP in `mcps/` and checks it. Nothing is done until `npm test` passes.

## 1. Ask before creating anything

Ask the user, and wait for their answers:

| Field | Example | Rule |
|---|---|---|
| name (folder) | `guitarist` | kebab-case, the folder `mcps/<name>/` and the package `@mpm/<name>-mcp` |
| id | `guitarist` | unique: CLI, data folder |
| display name | `Guitarist` | shown to the user and the AI |
| kind | `musician` | `daw` (talks to a running DAW), `analyzer` (reads audio, returns notes) or `musician` (composes one instrument's part for any plugin of it) |
| tool prefix | `guitar` | one word, unique: every tool is `<prefix>_<verb>_<thing>` |
| plugin choice | `tuning` | for a musician: what the user must choose where plugins or players differ (a map, a range, a tuning); never a default |
| first tool | `guitar_map` | start with something that reads, not writes |

Check that the folder, id and prefix are not taken (`ls mcps`). Show the plan
(the files below) and create it once the user agrees.

## 2. Files

```
mcps/<name>/
  package.json        @mpm/<name>-mcp, "version": "0.1.0"; copy the fields of another MCP
  index.ts            the Provider: identity, summary, tools
  server.ts           runMcp(<camelId>()) — copy from another MCP
  README.md           what it does, Setup (only if needed), table of its docs
  CHANGELOG.md        "## 0.1.0" + what it does (its own version)
  docs/commands.md    | You ask | Tool | What happens | + inputs
  tools/<verb>-<thing>.tool.ts
  __tests__/<name>.test.ts
  (data/, utils/*.util.ts, types/*.interface.ts, *.schema.ts only when needed)
```

`package.json` dependencies: `@mpm/core` as `"*"`, and only
what this MCP alone uses (common ones like zod are in the root).

`index.ts`:

```ts
import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.js';
import { ownPackage } from '@mpm/core/mcp/package.util.js';

import { mapTool } from './tools/map.tool.js';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function <camelId>(): Provider {
  return {
    id: '<id>',
    name: '<Display name>',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary: '<one line: what the user can do with it>',
    tools: () => [mapTool()],
  };
}
```

A tool:

```ts
import { defineTool } from '@mpm/core/mcp/define-tool.util.js';

export const mapTool = () =>
  defineTool({
    name: '<prefix>_map',
    title: '<Display name>: map',
    description: 'What it returns, when to call it, and what it never does.',
    input: {},
    mutates: false,
    async run() {
      return { /* only what was actually read */ };
    },
  });
```

Then register it:

- Root `README.md`: one row in the MCP table.
- Root `CHANGELOG.md`: a line "[<name> 0.1.0]" linking `mcps/<name>/CHANGELOG.md` under the next project release.
- `npm install` to link the workspace.

## 3. Rules

- **Never import another MCP.** A musician holds its own musical knowledge
  (`data/composition.data.ts`, what is playable, per-plugin data); generic
  code goes to `core/`.
- **A musician never writes to a DAW.** It composes and validates notes, writes
  MIDI files, and returns notes; a DAW MCP (e.g. `fender_write_midi`) writes them
  on a live track.
- **Guards in code:** no defaults for what the user must decide; check before
  changing; `mutates: true` for anything that changes the user's project or
  files; never report a step as done unless it was confirmed.
- **Errors:** throw `MpmError(code, message, hint)` from `@mpm/core/errors/mpm.error.js`.
- **Setup that changes the machine** goes in `setup` (CLI `<name> install`),
  never in a tool. Heavy dependencies go there too, not in package.json.
- **No `any`;** file names say what they are (`*.tool.ts`, `*.util.ts`, …).

## 4. Check

```sh
npm test
```

Report what was created. It starts at its own 0.1.0; the push skill bumps it when it changes.
