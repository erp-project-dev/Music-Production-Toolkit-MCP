# Drummer: pieces and plugin maps

The drummer composes with pieces; the map the user chooses gives each piece its
MIDI note. `drums_map` returns the same table.

| Piece | Drum | Articulation | EZdrummer 3 | General MIDI |
|---|---|---|---|---|
| `kick` | Kick | Hit | 36 | 36 (and 35) |
| `snare` | Snare | Center | 38 | 38 |
| `snare-rimshot` | Snare | Rimshot | 40 | 40 |
| `snare-sidestick` | Snare | Sidestick | 37 | 37 |
| `snare-edge` | Snare | Edge | 33 | 38 (as snare) |
| `tom-1` | Racktom 1 | Center | 48 | 48 |
| `tom-2` | Racktom 2 | Center | 47 | 47 |
| `tom-3` | Racktom 3 | Center | 45 | 45 |
| `floor-tom-1` | Floortom 1 | Center | 43 | 43 |
| `floor-tom-2` | Floortom 2 | Center | 41 | 41 |
| `hihat-closed` | Hi-hat | Closed Tip | 42 | 42 |
| `hihat-closed-edge` | Hi-hat | Closed Edge | 22 | 42 (as hihat-closed) |
| `hihat-open-1` | Hi-hat | Open 1 (slightly) | 24 | 46 (as hihat-open-2) |
| `hihat-open-2` | Hi-hat | Open 2 (half) | 46 (and 25) | 46 |
| `hihat-open-3` | Hi-hat | Open 3 (fully) | 26 | 46 (as hihat-open-2) |
| `hihat-pedal` | Hi-hat (foot) | Pedal Closed | 44 | 44 |
| `hihat-pedal-open` | Hi-hat (foot) | Pedal Open | 23 | 44 (as hihat-pedal) |
| `ride` | Ride | Bow Tip | 51 | 51 |
| `ride-bell` | Ride | Bell | 53 | 53 |
| `ride-edge` | Ride | Edge | 59 | 51 (as ride) |
| `crash-1` | Crash 1 | Crash | 55 | 49 |
| `crash-2` | Crash 2 | Crash | 49 | 57 |
| `crash-3` | Crash 3 | Crash | 57 | 57 (as crash-2) |

"(as …)": the map has no such piece, so the closest one plays, and the result
lists every substitution. A piece with nothing close in a map is refused and
nothing is written.

## Sources

- **EZdrummer 3**: Toontrack's standard layout (Main Room default),
  <https://cdn.toontrack.com/app/uploads/pdf/EZD3_standard_layout.pdf>.
  Expansions (EZX) with other pieces and custom remapped kits are not covered.
- **General MIDI**: the GM Level 1 percussion key map. Most drum plugins follow
  it for the basic pieces; check the loaded kit (40 is "Electric Snare" in GM
  and a rimshot in many kits).

A new plugin (GetGood Drums, Superior Drummer, Addictive Drums…) is one file in
`data/maps/`, transcribed from its official layout, never guessed: see
[development](development.md).
