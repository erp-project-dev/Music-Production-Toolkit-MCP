# Drummer commands

Before composing, the AI asks which drum plugin the MIDI is for (EZdrummer 3,
or `gm` for any other). Parts are composed with pieces; the map gives the notes.

| Tool | What it does | Example request |
|---|---|---|
| `drums_map` | Criteria, the pieces, and each plugin map | "Which note is the ride bell in EZdrummer?" |
| `drums_grooves` | Search/read your own MIDI groove folder (`MPM_GROOVES_DIR`) without changing its files | "Find a half-time verse groove to start from" |
| `drums_read_midi` | Read notes, channels, tracks, PPQ, tempo/meter and source hash; with `map`, each note's piece | "Read this EZdrummer MIDI before editing it" |
| `drums_validate_midi` | Map the pieces, check grid, duplicates, limbs and velocity rules; returns the notes | "Check this groove for General MIDI on a straight 1/32 grid" |
| `drums_write_midi` | Create a MIDI file or edit a range into a new file with backup | "Preview replacing beats 16–32 on track 0, channel 10" |

Note edits leave plugin configuration intact. No tool claims to have listened.
Rules and limits: [maps](maps.md), [drum rules](drum-rules.md),
[editing](editing.md).

## Your grooves as the musical base

Set `MPM_GROOVES_DIR` to a folder of MIDI grooves (no default). Call
`drums_grooves` with optional `section`, `feel`, `query`, `offset` and
`limit` to list patterns. `section` is intro, verse, pre-chorus, chorus,
bridge, solo, outro, fills or builds; `feel` is standard, half-time or
double-time (matched against folder names). Then pass a returned
`relativePath` to read the source notes, tempo/meter and velocity/timing
statistics. Files remain unchanged.

Adapt the rhythms and accents to the song. The groove's tempo, meter, triplets
and pitches do not silently become the song's. Verify target articulations,
prepare the full adaptation in memory and submit one create/replace batch.

## Live track

For a track in the open song, validate the whole part here, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

## Note representation and validation

```json
{
  "map": "ezdrummer-3",
  "notes": [
    { "piece": "kick", "beat": 0, "length": 0.125, "velocity": 127 },
    { "piece": "hihat-closed", "beat": 0, "length": 0.125, "velocity": 90 },
    { "piece": "snare", "beat": 1, "length": 0.125, "velocity": 127 },
    { "piece": "snare", "beat": 1.5, "length": 0.125, "velocity": 45, "role": "ghost" }
  ],
  "grid": { "division": 32, "triplet": false },
  "velocityPolicy": "strong-backbeat"
}
```

This is a `drums_validate_midi` input. `piece` is one of [the pieces](maps.md), velocity 1–127, beat/length in
quarter-note beats with beat 0 at song start. A triplet eighth uses
`division: 8, triplet: true` (1/3 quarter-note beat). Never use velocity to
simulate a different hi-hat opening or use sidestick automatically for ghosts.

For snare fills, use `role: "fill"` and a shared `fillId`, preserving accents
between 115 and 127 with a 127 peak in each fill. Keep quiet ghosts tagged as
ghosts. There is no timing humanization. Errors are returned; the validator
does not silently move notes or force velocities. When the map lacks a piece,
the closest one plays and the result lists it under `substitutions`. The
result returns the notes with their pitches, ready for a DAW MCP.

## Create a MIDI file

Call `drums_write_midi` with an explicit operation, map, notes, grid, channel,
PPQ and complete tempo/meter maps. Where it goes:

- `outputPath`, when the user gives one (its folder must exist);
- otherwise `~/Music/music-production-mcp/drummer/<name>.mid`, with `name`
  (e.g. "verse groove") or the date and time. A taken name gets `-2`, `-3`…

The result always gives the final `path`. For example:

```json
{
  "operation": "create",
  "name": "verse groove",
  "map": "gm",
  "notes": [{ "piece": "kick", "beat": 0, "length": 0.125, "velocity": 127 }],
  "grid": { "division": 32, "triplet": false },
  "channel": 10,
  "ppq": 960,
  "timeline": {
    "tempos": [{ "beat": 0, "bpm": 120 }],
    "meters": [{ "beat": 0, "numerator": 4, "denominator": 4 }]
  },
  "dryRun": true
}
```

The values above are examples, not defaults. Omit `dryRun` or set it to false to write after reviewing the plan.
Both timing maps must start at beat 0 and increase strictly. Meter changes
must occur at bar boundaries under the preceding meter. Export preserves
exact note ticks; the MIDI tempo field uses its standard integer microseconds
per quarter-note representation.

## Edit an existing MIDI file

First call `drums_read_midi` with `path` (and `map`, to see each note's piece); select the intended track/channel
and retain `sha256`. Then use:

```json
{
  "operation": "replace-range",
  "inputPath": "/path/to/original.mid",
  "expectedSha256": "replace with the hash from read_midi",
  "outputPath": "/path/to/edited-copy.mid",
  "trackIndex": 0,
  "channel": 10,
  "replaceRange": { "startBeat": 16, "endBeat": 32 },
  "map": "ezdrummer-3",
  "notes": [{ "piece": "snare", "beat": 16, "length": 0.125, "velocity": 127 }],
  "grid": { "division": 32, "triplet": false },
  "dryRun": true
}
```

Only the selected channel's notes in that track/range are replaced. Notes use
absolute song beats, not beats relative to the range. Empty notes explicitly
clear the selected range. Notes crossing a range boundary are refused. Source
PPQ and tempo/meter are preserved; a supplied replacement timeline is rejected.
Source files must have explicit complete tempo/meter metadata for editing;
the tool does not assume 120 BPM or 4/4 when metadata is absent. Other tracks,
CC, program changes and metadata remain intact. Unsupported format 2/SMPTE,
unmatched Note On/Off or same-pitch overlaps are refused.

The original remains unchanged and an exact hash-named backup is created next
to the destination before writing. Existing output files are never replaced.
Results include `written`, file hashes, mapping provenance, validation and
`soundChecked: false`; MIDI validation must not be reported as audible testing.
