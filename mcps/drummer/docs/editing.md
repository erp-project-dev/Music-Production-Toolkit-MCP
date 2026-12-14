# Drummer: editing MIDI

## MIDI files

New files have balanced Note On/Off, exact PPQ positions, tempo/meter metadata,
and no inserted program changes or CC. Beat 0 is song start and durations use
quarter-note beats. Bar calculations use all meter changes, with changes
required at bar boundaries. A PPQ that cannot represent a subdivision exactly
is rejected instead of rounding the music off the grid.

Editing selects a zero-based track index, channel 1–16 and explicit beat range.
It requires the source hash from `drums_read_midi`, refuses notes crossing
the selection boundary and preserves other notes, tracks and events. Existing
program/CC events are retained and listed in the plan; they are never silently
added or stripped. The complete target drum track/channel is revalidated
before publishing an edit; unchanged velocities retain their dynamics.

Writes always target a **new** `.mid` path and never overwrite the original.
Before an edited copy is published, an exact recoverable source backup is
written next to the destination with a content-hash suffix. Existing outputs
are refused. The source is checked again before writing. Dry runs perform validation without writing files or backups.

## The open song

For a track in the open song, validate the whole part here, then a DAW MCP
writes it (it reads the current part first and writes over the same range).

This validates MIDI against the chosen map, not the rendered sound.
`soundChecked` is always false. Plugin settings are never changed.
