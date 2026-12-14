# Bassist: MIDI ranges and rules

Basic playing only: plain notes, one line. Key switches (slap, harmonics,
slides, mutes, ghosts) are not written: the point is the bass line.

The range comes from the plugin the user chooses: `"ezbass"` below, or
another plugin's own lowest and highest note. Bass plugins differ by an
octave, so the AI asks instead of assuming.

## EZbass

Source of its range: Toontrack's *EZbass Key Switch Layout*
(`/Library/Documentation/Toontrack/EZbass Key Switch Layout.pdf`), checked
against the 1256 factory MIDI files of EZbass 1.3.4.

### Naming

Toontrack names notes with **C3 = MIDI 60**, so C1 = 36.
Tools take absolute MIDI numbers; other DAWs (C4 = 60) show the same numbers
one octave higher in name.

### Range

| | Notes | MIDI |
|---|---|---|
| Playable | A0 – E4 | 33–76 |
| Key switches (not written) | below A0 | 15–32 |

The bass usually starts at **C1 (36)**. Notes from A0 to B0 are accepted with a
warning: whether they sound depends on the loaded bass and its tuning.

## What is validated (before anything is written)

- Every note is in the playable range.
- Notes start and end on the requested grid.
- One line: overlapping notes are allowed but warned (EZbass plays them
  legato); the same pitch never overlaps itself.

The same rules apply to any bass plugin. It does not know which bass is
loaded, and it never claims how it sounds.
