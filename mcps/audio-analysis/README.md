# Audio analysis

MCP that turns a recording of one instrument into a proposal of notes on the
song grid: drum hits by role (kick, snare, hi-hat, toms, cymbals), or pitched
notes for bass and a synth line. It only reads: a musician MCP validates the
notes and writes a MIDI file, or a DAW MCP writes them on a live track.

It is an estimate, never an exact transcription: review it by ear.

## How it works

- **Drums:** two trained models vote. [ADT_STR](https://github.com/pier-maker92/ADT_STR)
  (two variants, each run twice with the audio shifted) proposes hits;
  [ADTOF](https://github.com/xavriley/ADTOF-pytorch) checks them. A hit is kept
  when enough runs agree and ADTOF hears it too. Optionally, what was not heard
  is completed with the drum criteria (marked `added`).
- **Bass and synth:** pitch tracking (librosa pyin) plus note onsets; one line
  at a time (chords and pads are not transcribed).
- **Timing:** seconds become song beats with the tempo, where the audio starts
  and its pre-roll, then snap to the grid you choose.

## Setup

It uses the project's own Python (see the root README: `./install.sh`). Then:

```sh
.runtime/node/bin/node mcps/audio-analysis/server.ts install     # about 1.5 GB: PyTorch and the models
.runtime/node/bin/node mcps/audio-analysis/server.ts uninstall
```

The models are downloaded into `.runtime/`, never copied into this repository.
ADT_STR is licensed CC-BY-SA 4.0.

## Docs

| Doc | What |
|---|---|
| [commands.md](docs/commands.md) | What you can ask |
| [CHANGELOG.md](CHANGELOG.md) | Changes |
