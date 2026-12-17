# Agent notes

## Layout

One monorepo of independent MCPs (npm workspaces). The user installs the repo
once and registers only the MCPs they want.

| Folder | Package | What |
|---|---|---|
| `mcps/<name>/` | `@mpm/<name>-mcp` | One DAW, analyzer, musician or prompt MCP: its own server, tools, README, docs, CHANGELOG, tests. A musician also holds how to compose and play its instrument: criteria (`data/composition.data.ts`), what is playable, default feel |
| `core/` | `@mpm/core` | Generic code: the `Provider` contract, MCP server/CLI, MIDI files, errors. Nothing musical |

- Dependencies only downward: mcps → core. An MCP never imports another MCP.
- Musical knowledge goes to its musician MCP; generic code to core. Nothing
  musical in core.
- Common dependencies (zod, MCP SDK) are in the root package.json; an MCP
  declares only what it alone uses (`@mpm/*` as `"*"`). Heavy dependencies go
  in its setup, not in package.json.
- New MCP: `.claude/skills/new-mcp/SKILL.md`. `core/__tests__/contract.test.ts`
  finds every MCP and checks the contract and the package names.

## MCP roles

- A musician MCP (drummer, bassist, keyboardist, guitarist, vocalist) is one player of
  the band: it composes and validates its part for any plugin of its
  instrument, writes MIDI files and returns notes. It never writes to a DAW.
  Where plugins differ (a drum map, a bass range), the plugin is an input the
  user chooses, with data per plugin (e.g. `data/maps/`), never a separate MCP.
- A DAW MCP (studio-pro) writes notes on live tracks (`fender_write_midi`).
- An analyzer MCP (audio-analysis) only reads audio and returns notes.
- A prompt MCP (suno) turns lyrics, structure and style into the input of an
  outside tool, as text to copy; it calls no service.
- MCPs never name each other (tools, ids, folders); the AI routes notes
  between them. The roles the AI is told are `ROLE_GUIDE` in
  `core/mcp/mcp-server.util.ts`; `contract.test.ts` checks the names.

## Code

- TypeScript, one strict standard (`tsconfig.json`; DAW-side scripts extend
  it). No `any`: interfaces, types, or `unknown` + validation (Zod in Node,
  type guards inside the DAW). `core/__tests__/standards.test.ts` enforces it.
- File names say what they are: `*.contract.ts`, `*.interface.ts`, `*.tool.ts`,
  `*.handler.ts`, `*.schema.ts`, `*.client.ts`, `*.util.ts`, `*.test.ts`.
- Imports in groups: node:, packages, @mpm/*, ../, ./ — `@mpm/...` between
  packages, relative inside one. Biome formats and lints (`npm run format`).
- Inside Studio Pro: never `throw`, never call a host member that may be
  missing (bridge/types/studio-host.d.ts marks those optional). Return `mpmFail(...)`.

## Behaviour

- Guards in code, not in prompts: tools take no defaults for what the user
  must decide, and check the live project before changing it.
- Never report a step as done unless the DAW confirmed it.
- Nothing an MCP starts outlives its work: a server exits when its client
  closes stdin; a helper process it spawns (the Studio Pro doorbell daemon)
  quits on its own once no server uses it. Several clients (Claude, Codex) may
  run at once: shared resources (the MIDI port, the mailbox) take turns.
- Setup that changes the user's machine is CLI-only (`node mcps/<mcp>/server.ts install`), never a tool.

## Checks and releases

- `./install.sh` puts the project's own Node and Python (versions:
  `runtime.json`) in `.runtime/`, and on every run removes what the repository
  no longer asks for. MCPs needing Python add packages to its one venv through
  `@mpm/core/runtime/python.util.ts`; never the user's own Python or Node.
- No build: Node (22.18+) runs the `.ts` files; imports name `.ts` files and
  only erasable TypeScript is allowed. The Studio Pro bridge is the exception:
  its setup compiles it to ES2017.
- Tests live in each package's `__tests__/`; there is no root test folder.
- `npm test` (lint + types + tests) must pass. Real-DAW checks are
  manual, on a scratch song.
- Versions like an npm monorepo: the project has its version (root
  package.json, no git tags); each MCP has its own (its package.json, reported
  to the client) and its own CHANGELOG under its own version numbers. Only
  what changed gets a new version. Root CHANGELOG.md, per project release, a
  line per changed MCP with the version it reached, linking its CHANGELOG;
  changes to `core/` and `site/` are written there, with no CHANGELOG of their own.
- Never push automatically: `.claude/skills/push/SKILL.md` (push, and release
  when asked).
- The web page (`site/`) is published only when the user asks: push first,
  then `gh workflow run pages.yml` (it builds what is on main).
