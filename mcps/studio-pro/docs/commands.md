# Fender Studio Pro: what you can do

Ask your AI in your own words; it picks the tool. Every change is checked
against the open song first, and nothing is reported as done unless Studio Pro
confirmed it. Project operations need Studio Pro open with a song; status can
be checked without one (see [setup](setup.md)).

These are its eight tools; input schemas are available through `tools/list`.

## Commands

| You ask | Tool | What happens |
|---|---|---|
| "Is Studio Pro connected?" | `fender_status` | Whether the bridge answers and which song is open. If the bridge is not installed, it gives the install command; the AI asks you before running it |
| "What tracks do I have?" | `fender_list_tracks` | Tracks in order: name, type, folder, colour |
| "Start a new project" · "A blues trio with organ, no vocals" | `fender_create_tracks` | The AI asks what kind of project it is and designs a basic layout for it (an [example](../examples/layout-rock.json) guides it). Shows a preview first and creates only after you approve it. Basic on purpose: expand it afterwards |
| "Add 2 riff guitars, left and right" · "Add a third lead guitar, centre" | `fender_create_tracks` | Creates tracks by the [naming convention](conventions.md): names, pan, folder, bus. Continues numbering after existing tracks |
| "Rename Gtr to guitar-lead" · "Pan guitar-lead-2 to -30" | `fender_update_track` | Renames (by the convention), or pans one track. Result includes the previous values |
| "Set the tempo here to 137.5 BPM" | `fender_set_tempo` | Changes the tempo segment at the playhead; returns the previous and read-back BPM |
| "Show the current marker positions" | `fender_list_markers` | Reads recall slots 1–20, reports positions and whether enumeration is complete, then restores the cursor |
| "Read the MIDI on drums" | `fender_read_midi` | Reads all live parts/notes, output-port label, a revision and songStart; requires stopped transport |
| "Write this drum part on drums from bar 2" | `fender_write_midi` | Writes notes from an instrument MCP in one undo step, with backup and read-back ([live MIDI](live-midi.md)) |
| `fender_read_song_info` | None |
| `fender_write_song_info` | `expectedSha256` (from the read; `null` if no file yet), `info`: `song`, `sections` [{`name`, `start`, `end`}] in order; optional `description`, `genre`, `key`, `meter` |
| "The song parts are: intro 1–4, verse 5–12…" · a screenshot of the markers/arranger | `fender_read_song_info` → `fender_write_song_info` | Keeps title, description, genre, key, meter and sections in `mpm-song.yml` in the song folder; musicians read it to play only in their sections |

## Inputs

| Tool | Inputs |
|---|---|
| `fender_status` / `fender_list_tracks` | None |
| `fender_create_tracks` | `tracks` (designed for your project), `extend` (groups already in the song you asked to add more to, e.g. `["guitar-lead"]`), `confirm` (the code from the preview, after you approve it). Without `confirm` it only previews |
| Each item in `tracks` | Required: `instrument` and `type` (`audio-mono`, `audio-stereo`, `instrument`). Optional: `role`, `side` (`left`/`right`), `pan` (−100..100) |
| `fender_update_track` | `track`: exact existing name. Optional changes: `name`, `pan` (−100..100) |
| `fender_set_tempo` | Required: `bpm`, a positive number (fractions allowed). The DAW enforces its live tempo range |
| `fender_list_markers` | None. Requires stopped playback/recording and Bars transport display |
| `fender_read_midi` | Required: `track`, the exact existing instrument-track name |
| `fender_write_midi` | `track`, `expectedRevision`, `operation` (`create-part`, `replace-part`, `add-notes`, `replace-range`), `part` (edits), `startBeat`, `endBeat`, `notes`; optional `dryRun` |

For example, preview two mono riff guitars (nothing changes until you approve and the AI sends the preview's `confirm` code):

```json
{
  "tracks": [
    { "instrument": "guitar", "role": "riff", "side": "left", "type": "audio-mono" },
    { "instrument": "guitar", "role": "riff", "side": "right", "type": "audio-mono" }
  ]
}
```

## Rules it follows

Names, order, folders, buses and guards: [conventions](conventions.md).
In a song with content it only adds, never changes or removes, and asks
instead of guessing.

Renaming a track does not rebuild its folder, bus or routing. Creating tracks
reports individual step results, including partial failures.

BPM changes apply to the tempo segment at the current playhead, not the whole
tempo map. A mismatched read-back is reported as an error, even if a change
may have occurred.

Not available, because Studio Pro 8 offers no way to do it from a script: the song's
key signature and creating markers (see [markers](markers.md)). Set them by hand.

Other internal bridge operations, including raw song settings and generic
commands with arguments, are not exposed as MCP tools. Instrument loading,
recording and export are not available through this catalog.
