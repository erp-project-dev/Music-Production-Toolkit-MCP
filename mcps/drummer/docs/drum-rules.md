# Drummer: drum writing rules

A folder of your own MIDI grooves can be the musical starting point.
Set `MPM_GROOVES_DIR` in the MCP server's environment to that folder; there is
no default. `drums_grooves` lists its MIDI files (filtered by section,
feel or name, from folder names such as `02 Verse/02 Half-Time`) and reads one
into memory with its velocities and timing. It never changes the files.

Use a groove's rhythms, accents and transitions, adapted to the song. Its
tempo, meter, triplets and pitches (snare 40, hi-hat 25/26/61/63…) do not
carry over by themselves: adapt by verified musical function and compose the
full result in memory before a single commit.

- Use `snare` for ordinary hits. Use rimshot/sidestick only with an
  intentional musical request and verified articulation. A quiet ghost is
  not automatically a sidestick.
- Choose hi-hat openness by articulation. Velocity controls dynamics, not
  opening. Lengthening a cymbal note does not guarantee longer sample sustain.
- Adapt fills to the actual loaded toms and cymbals. Do not write a third rack
  tom just because the map contains one.
- Respect two hands/two feet, incompatible simultaneous articulations,
  accidental duplicates and pauses. Double kick alternates the kick in
  time. The validator checks simultaneous limb use; it cannot prove every
  biomechanical transition or musical choice.
- Compose to the requested style, riff, structure and dynamics. Vary grooves
  and fills deliberately and leave space for other instruments. The AI
  supplies the musical notes; code checks them rather than imposing a genre.
- Timing stays exactly on the explicitly requested binary or triplet grid:
  100% quantized, no swing or temporal humanization. Velocities never move
  onsets. Both onset and note end are checked.
- Velocity: `velocityPolicy: "preserve"` (default) keeps the dynamics you
  write. `"strong-backbeat"`, only when the user asks for it, requires main
  kick/snare at 127 and strong snare fill hits 115–127 with a 127 peak per
  named fill. Mark `role: "ghost"` / `role: "fill"` (with `fillId`) so
  intentional dynamics are not flattened.
- Tools require the requested grid and, when creating a file, an explicit
  complete tempo/meter map, channel and PPQ: nothing is assumed from another
  song.
