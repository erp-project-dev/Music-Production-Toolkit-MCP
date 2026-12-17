# Changelog: Fender Studio Pro

Sections are versions of this MCP (its package.json), not of the project. The project's releases: [CHANGELOG](../../CHANGELOG.md).

## 0.1.0

- Status of the bridge and the open song.
- Track layouts by naming convention (folders, buses, pan), with a preview
  before creating; track rename and pan.
- Tempo at the playhead, marker positions (read only).
- Live MIDI: `fender_read_midi` (parts, notes, revision, songStart) and
  `fender_write_midi` (one undo step, recovery backup, rollback and read-back)
  for notes composed by the instrument MCPs.
- Song metadata in the song folder (`mpm-song.yml`: title, description,
  genre, key, meter, sections by bars, lastUpdate): `fender_read_song_info`
  and `fender_write_song_info`, guarded by the file's hash.
- Live MIDI finds the track inside a folder of the same name.
- Several AI clients at once (Claude, Codex…): one background process owns the
  MIDI port while any client is open (and quits after the last one closes); requests from different
  clients take turns in the mailbox instead of overwriting each other.
- Setup: installs the MPM Bridge device and the MPM Track Edit task.
