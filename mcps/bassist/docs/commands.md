# Bassist commands

Ask your AI in your own words; it picks the tool. Before composing it asks
which bass plugin the MIDI is for. Ranges and rules:
[MIDI ranges and rules](midi.md).

| You ask | Tool | What happens |
|---|---|---|
| "How do you write bass?" | `bass_map` | Criteria, the note naming and the plugin ranges |
| "Find a straight 4/4 rock bass groove for a verse" | `bass_grooves` | If EZbass is installed: searches its MIDI library by words; reads one groove's notes |
| "Read this MIDI file" | `bass_read_midi` | Notes, tracks, channels, tempo/meter and the hash needed to edit it |
| "Check this bass line" | `bass_validate_midi` | Range, grid, one line; changes nothing |
| "Write this bass line to verse-bass.mid" | `bass_write_midi` | Creates a new file, or replaces a range into a new file with a backup; validated first |

## Live track

For a track in the open song, validate the whole part here, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

## Inputs

| Tool | Inputs |
|---|---|
| `bass_map` | None |
| `bass_grooves` | Optional `query` (words), `relativePath` (to read one), `offset`, `limit` |
| `bass_read_midi` | `path` |
| `bass_validate_midi` | `range`, `notes`, `grid` |
| `bass_write_midi` | `operation` (`create` / `replace-range`), `outputPath` or `name` (default folder `~/Music/music-production-mcp/bassist/`), `channel`, `range`, `notes`, `grid`; create: `ppq`, `timeline`; edit: `inputPath`, `expectedSha256`, `trackIndex`, `replaceRange`; optional `dryRun` |

`range` is `"ezbass"`, or `{ "low": 28, "high": 67 }` for another plugin
(MIDI pitches, C3 = 60).

A note is `{ pitch, beat, length, velocity }`: absolute MIDI pitch, beats are
quarter notes from song start.

Example: two eighths:

```json
{
  "range": "ezbass",
  "notes": [
    { "pitch": 40, "beat": 0, "length": 0.5, "velocity": 110 },
    { "pitch": 43, "beat": 0.5, "length": 0.5, "velocity": 100 }
  ],
  "grid": { "division": 8, "triplet": false }
}
```
