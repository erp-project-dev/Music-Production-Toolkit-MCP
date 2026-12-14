# Audio analysis: commands

| You ask | Tool | What happens |
|---|---|---|
| "Pass /path/drums.wav to MIDI, 140 BPM, it starts at bar 2" | `audio_analyze` | Drum hits by role on the grid; then a drum MCP maps them to the notes of your kit |
| "Transcribe this bass line" | `audio_analyze` | Bass notes (pitch, beat, length, velocity) on the grid |
| "Take the synth melody from this file" | `audio_analyze` | One synth line; chords are not transcribed |

Inputs of `audio_analyze` (no defaults: the AI asks what is missing):

- `instrument`: `drums`, `bass` or `synth`.
- One source: `file` (absolute .wav/.aiff/.flac path) or, for drums, `stems`
  (one file per piece: `{"kick": "/…/kick.wav", …}`).
- `bpm`, `startBeat` (song beat where the audio starts), `grid` (0.25 = sixteenths).
- Optional `offsetSeconds`: silence or pre-roll before `startBeat`.
- Drums also: `beatsPerBar`, and `complete` (fill in what was not heard with
  the drum criteria, marked `added`).

A full mix (other instruments in the audio) is refused for drums: analyze a
drums-only recording or stem. It reads only and never changes the song.
