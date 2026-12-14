# Studio Pro: live MIDI

`fender_read_midi` and `fender_write_midi` read and write notes on an existing
instrument track of the open song. The notes come composed and validated from
a plugin MCP; Studio Pro does not know which
instrument is on the track.

## Flow

1. Compose and validate the **whole** part with the instrument MCP.
2. `fender_read_midi` with the exact track name: parts (1-based numbers and
   bounds), notes, `revision` and `songStart`.
3. `fender_write_midi` once, with that revision:

```json
{
  "track": "drums",
  "expectedRevision": "the 64-character revision from fender_read_midi",
  "operation": "replace-part",
  "part": 1,
  "startBeat": 0,
  "endBeat": 64,
  "notes": [{ "pitch": 36, "beat": 0, "length": 0.125, "velocity": 127 }],
  "dryRun": true
}
```

The values are examples, not defaults.

## Operations

- `create-part`: ONE new part over the range (for a song, the whole song); it
  takes the track name. Omit `part`. It cannot overlap another part.
- `replace-part`: replace every note of an existing part; give its complete bounds.
- `add-notes` / `replace-range`: small edits the user asked for, inside one
  part. Notes crossing the range edges are refused.

Do not build a part with repeated small writes. Empty notes only create an
empty part or clear the chosen range.

## Where a part goes

1. The bar the user names.
2. Otherwise `songStart`: where the song starts (bar 2, after an empty lead-in
   bar). If it is `null`, ask.

Beats are absolute quarter notes from song beat 0; bars follow the song's real
meter changes. Notes before the song start are written with a
`songStartWarning` (fine for a pickup or count-in the user asked for).

## Guards

- Playback and recording stopped. An outdated revision, a missing or ambiguous
  track, changed routing, or a looped or trimmed part blocks the write.
- Before touching MIDI, a full JSON recovery snapshot is saved in the bridge
  mailbox (`backup`). Shared part copies are made independent first.
- The whole note batch is prepared, then applied in one undo transaction. If
  the read-back fails, the transaction is cancelled and the original restored
  (`rolledBack: true`).
- `confirmed` / `written` are true only after Studio Pro's read-back. If not
  sure, `mayHaveChanged` is true: inspect `after` and `backup`, do not retry
  blindly.
- `dryRun: true` previews without writing. Plugins, routing and mix are never
  changed. No tool claims to have listened (`soundChecked: false`).
