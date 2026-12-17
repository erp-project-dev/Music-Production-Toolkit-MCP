<p align="center">
  <img src=".github/assets/logo.png" alt="music-production-mcp logo" width="200" height="200">
</p>

# music-production-mcp

Independent MCP servers for music production. Install only the ones you use.

| MCP | What it does |
|---|---|
| [studio-pro](mcps/studio-pro/README.md) | Fender Studio Pro 8: tracks, tempo, markers, read and write live MIDI |
| [drummer](mcps/drummer/README.md) | Drum parts for the drum plugin you choose (EZdrummer 3, General MIDI) |
| [bassist](mcps/bassist/README.md) | Bass lines for any bass plugin (EZbass, or its range) |
| [keyboardist](mcps/keyboardist/README.md) | Keys parts for any 88-key plugin, humanized by default |
| [guitarist](mcps/guitarist/README.md) | Rhythm and lead guitar in your tuning, every chord playable (with its tab) |
| [vocalist](mcps/vocalist/README.md) | Vocal melody ideas: lead, harmony and backing for a voice type |
| [suno](mcps/suno/README.md) | A Suno prompt from the song's lyrics, structure and style, ready to copy |
| [lyricist](mcps/lyricist/README.md) | Lyrics in any language, ready to copy; fitted to a melody when you name one |
| [audio-analysis](mcps/audio-analysis/README.md) | Audio to notes: drums, bass, a synth line |

The musician MCPs are the players of a band: each composes and validates its
part for any plugin of its instrument (asking which one when it matters), and
writes MIDI files or hands the notes to a DAW MCP (studio-pro) to write them
on a live track.

## Requirements

- macOS, Git and an MCP client (Claude Code, Codex, Claude Desktop…).

Nothing else: `./install.sh` brings the project's own Node and Python into
`.runtime/` inside the repository. Your own Node and Python, whatever their
version, are never used or changed. (If you prefer your own Node, it must be
22.18 or newer: it runs the TypeScript sources directly, with no build.)

## Install

**For AI agents:** ask the user which MCPs from the table they want, then:

1. Clone this repository (once) and run `./install.sh` in it. Show the user
   what it installs first.
2. Register each MCP in the client, named after it: command
   `<repo>/.runtime/node/bin/node`, args `["<repo>/mcps/<mcp>/server.ts"]`.
3. Follow the *Setup* section of that MCP's README, if it has one. Show the
   user what it changes and run it only after they agree.

By hand, for example with Claude Code:

```sh
git clone https://github.com/erp-project-dev/Music-Production-Toolkit-MCP music-production-mcp
cd music-production-mcp && ./install.sh
claude mcp add drummer -s user -- "$PWD/.runtime/node/bin/node" "$PWD/mcps/drummer/server.ts"
```

Or with Codex (it keeps its own list in `~/.codex/config.toml`: an MCP
registered in Claude is not in Codex until you add it there too):

```sh
codex mcp add drummer -- "$PWD/.runtime/node/bin/node" "$PWD/mcps/drummer/server.ts"
```

**Update:** `git pull`, then `./install.sh` again. It leaves `.runtime/`
exactly as the new version asks: other Node and Python versions, and packages
no longer listed, are removed; MCPs already set up are set up again.

**Remove:** `rm -rf .runtime node_modules` (and each MCP's `uninstall`, if it
installed something outside the repository, like the Studio Pro bridge).

## Where files go

- New MIDI files without a path: `~/Music/music-production-mcp/<mcp>/`
  (`MPM_MUSIC_DIR` changes it). Existing files are never overwritten.
- Each MCP's own data (setup, backups): `~/Library/Application Support/music-production-mcp/<mcp>/`
  (`MPM_HOME` changes it).

## To do

- **Windows support:** the default folders above, the Studio Pro bridge
  (virtual MIDI port, profile paths) and the install steps are macOS only.
- **Studio Pro errors that say what to do:** every error the bridge returns
  should carry a hint for the AI, e.g. "stop playback and recording before
  reading/editing MIDI" → "Studio Pro is playing: stop the transport and try
  again". Today several come back as `DAW_REJECTED` with no hint.

## Repository

| Folder | What |
|---|---|
| `mcps/` | The MCPs, each with its own README, docs and CHANGELOG. A musician MCP also holds how to compose and play its instrument. |
| `core/` | Shared code: the MCP contract, MIDI files, errors. |

Versions work like an npm monorepo: the project has its version (root
`package.json`), and each MCP has its own, with its own CHANGELOG.
[CHANGELOG.md](CHANGELOG.md) lists each project release with the MCPs that
changed in it and the version each one reached, plus the changes to `core/`
and the web page. `npm test` checks the whole repository.

## Credits

Created by **Eduardo Rodríguez**, guitarist of **ERP Project**
([Instagram](https://www.instagram.com/erpprojectofficial) ·
[YouTube](https://www.youtube.com/@ERPProject)).

MIT. Not affiliated with Fender, PreSonus or Toontrack.
