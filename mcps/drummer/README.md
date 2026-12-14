# Drummer

MCP that plays the drummer of the band: it composes drum parts with **pieces**
(kick, snare, hi-hat openings, toms, ride, crashes), then writes them for the
drum plugin you choose. The AI asks which plugin the MIDI is for; each plugin
has its own map of notes. Composition criteria, reference grooves from your
library, validation, and MIDI files with backups. For a live track, the notes
go to a DAW MCP. It validates MIDI, not sound.

Maps: **EZdrummer 3** (standard layout) and **General MIDI** (any other
plugin, basic pieces). A new plugin is one map file from its official layout.

No setup.

## Docs

| Doc | What |
|---|---|
| [commands.md](docs/commands.md) | What you can ask, each tool and its inputs |
| [maps.md](docs/maps.md) | The pieces, and their note in each plugin map |
| [drum-rules.md](docs/drum-rules.md) | Grooves, grid, velocity policies |
| [editing.md](docs/editing.md) | Editing MIDI files: guards and backups |
| [development.md](docs/development.md) | Code layout, adding a map, tests |
| [CHANGELOG.md](CHANGELOG.md) | Changes |
