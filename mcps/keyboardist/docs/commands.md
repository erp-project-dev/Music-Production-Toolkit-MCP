# Keyboardist commands

| You ask | Tool | What happens |
|---|---|---|
| "How do you write keys?" | `keys_map` | Range, naming (C3 = 60), the default feel and voicing tips |
| "Read this MIDI file" | `keys_read_midi` | Notes, tempo, meter and the hash needed to edit it |
| "Check these chords" | `keys_validate_midi` | Range, grid, repeats of a held key, two-hand limit; changes nothing |
| "Write the piano intro to a file" | `keys_write_midi` | Checks on the grid, humanizes (unless quantized), writes a new file |
| "Write the verse chords on the Piano track" | `keys_perform` | Checks, humanizes (unless quantized) and returns the played notes for a DAW MCP to write over the same range |

## Feel

- **humanized** (default): each start moves up to ±0.02 beats (about 10 ms at
  120 BPM), each velocity up to ±8, chord notes do not land exactly together.
  The same seed gives the same result, so the dry run is what gets written.
- **quantized**: exactly on the grid. Only when you ask for it 100% quantized.
- `humanize: { timing, velocity, seed }` changes the amount when you ask for
  more or less.

## Live track

For a track in the open song, play the whole part with `keys_perform`, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

## Basic playing

- Plain notes, no pedal: notes ring for their written length.
- The loaded plugin is not detected; synths and organs may have a narrower
  range than the 88 keys.
