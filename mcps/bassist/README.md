# Bassist

MCP that plays the bassist of the band: bass lines with plain notes, one line,
locked with the kick. The AI asks which bass plugin the MIDI is for: EZbass
(its range is known), or another plugin's range (its lowest and highest note:
plugins differ by an octave). If EZbass is installed, it also searches its
groove library. MIDI files with backups, or notes for a DAW MCP to write on a
live track. It validates MIDI, not sound.

No setup. The EZbass library is read from
`/Library/Application Support/EZbass/MIDI` (`MPM_EZBASS_MIDI` to change it).

## Docs

| Doc | What |
|---|---|
| [commands.md](docs/commands.md) | What you can ask, each tool and its inputs |
| [midi.md](docs/midi.md) | Ranges, naming, what is validated |
| [CHANGELOG.md](CHANGELOG.md) | Changes |
