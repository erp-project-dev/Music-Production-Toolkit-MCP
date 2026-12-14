# Guitarist commands

Ask your AI in your own words; it picks the tool. Before composing it asks
your tuning and whether the part is rhythm or lead.

| You ask | Tool | What happens |
|---|---|---|
| "Which tunings do you know?" / "Write me a guitar riff" | `guitar_map` | What it asks first, the tunings, the fretboard limits and the criteria for rhythm and lead |
| "Read this MIDI file" | `guitar_read_midi` | Notes, tracks, channels, tempo/meter and the hash needed to edit it |
| "Check these chords in drop D" | `guitar_validate_midi` | Fretboard, grid, one note per string, stretch; returns each chord's tab; changes nothing |
| "Write the chorus rhythm to chorus-gtr.mid" | `guitar_write_midi` | Creates a new file, or replaces a range into a new file with a backup; validated first |

## Live track

For a track in the open song, validate the whole part here, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

## Inputs

| Tool | Inputs |
|---|---|
| `guitar_map` | None |
| `guitar_read_midi` | `path` |
| `guitar_validate_midi` | `part` (`rhythm` / `lead`), `tuning`, `notes`, `grid` |
| `guitar_write_midi` | The same, plus `operation` (`create` / `replace-range`), `outputPath` or `name` (default folder `~/Music/music-production-mcp/guitarist/`), `channel`; create: `ppq`, `timeline`; edit: `inputPath`, `expectedSha256`, `trackIndex`, `replaceRange`; optional `dryRun` |

`tuning` is `standard`, `drop-d`, `eb-standard`, `d-standard`, `drop-c`,
`seven-standard`, `seven-drop-a`, or `{ "strings": [38, 45, 50, 55, 59, 64] }`
(open strings, lowest first, MIDI pitches with C3 = 60).

Notes are at sounding pitch (standard low E = 40). A chord is the notes
starting together. Each chord comes back with its fingering, lowest string
first: an open E major is `022100`, a G5 power chord `355xxx`.
