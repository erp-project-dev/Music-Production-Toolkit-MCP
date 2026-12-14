# Vocalist commands

Ask your AI in your own words; it picks the tool. Before composing it asks who
sings (voice type or your own range), the key and the chords.

| You ask | Tool | What happens |
|---|---|---|
| "What voice types are there?" / "Write me a vocal melody" | `vocal_map` | What it asks first, the voice ranges and the criteria for lead, harmony and backing |
| "Check this lead for a baritone" | `vocal_validate_midi` | Range, grid, one note at a time, leaps, breaths; changes nothing |
| "Write the chorus lead to chorus-lead.mid" | `vocal_write_midi` | Creates a new file, or replaces a range into a new file with a backup; validated first |
| "Add a harmony a third above" | `vocal_write_midi` | Same, with `part: harmony` and the lead to check clashes |

Order: the lead first; harmony and backing once you approve the lead. One part
per file.

## Live track

For a track in the open song, validate the whole part here, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

## Inputs

| Tool | Inputs |
|---|---|
| `vocal_map` | None |
| `vocal_validate_midi` | `part` (`lead` / `harmony` / `backing`), `voice`, `notes`, `grid`; optional `lead` |
| `vocal_write_midi` | The same, plus `operation` (`create` / `replace-range`), `outputPath` or `name` (default folder `~/Music/music-production-mcp/vocalist/`), `channel`; create: `ppq`, `timeline`; edit: `inputPath`, `expectedSha256`, `trackIndex`, `replaceRange`; optional `dryRun` |

`voice` is `{ "type": "tenor" }` (soprano, mezzo-alto, tenor, baritone, bass)
or `{ "custom": { "low": 50, "high": 67 } }` (MIDI pitches, C3 = 60).

A note is `{ pitch, beat, length, velocity }`: absolute MIDI pitch, beats are
quarter notes from song start.
