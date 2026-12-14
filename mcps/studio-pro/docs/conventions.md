# Fender Studio Pro: track conventions and guards

How `fender_create_tracks` and `fender_update_track` name, place and check
tracks. Applied in code, not by the AI.

## The convention

| What    | Rule                                                                                                                                                               | Example                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Track   | `instrument[-role][-side \| -n]`, lower case, kebab-case                                                                                                           | `guitar-riff-left`, `guitar-lead-2`, `bass`  |
| Side    | `left`/`right` pans hard (−100 / 100)                                                                                                                              | `guitar-riff-right` → 100                    |
| Pan     | Required when an instrument+role has 2+ tracks and no side                                                                                                         | `guitar-lead-1..3` need a pan each           |
| Numbers | Tracks sharing instrument+role without a side; continue after existing ones                                                                                        | `synth-pad-3` after `-1`, `-2`               |
| Folder  | One per instrument-role, even with one track (keeps the order: Studio Pro puts folders after loose tracks). A track without a role stays loose unless there are 2+ | `guitar-riff/`, `synth-lead/`, `drums` loose |
| Bus     | `bus-instrument-role`, only with 2+ tracks of that role; tracks are routed to it                                                                                   | `bus-guitar-riff`                            |
| Order   | Groups in a fixed order: drums, percussion, bass, synth, keys, guitar, any other, vocal last                                                                       | whatever order you ask in                    |
| MIDI    | Instrument tracks are created empty, with their name. Pan applies once an instrument is loaded (no mixer channel before)                                           | `drums`, `bass`                              |
| Colour  | Not managed: tracks take their folder's colour (Studio Pro: _track colour follows folder_). No explicit track or folder colours are set                            | —                                            |

## Layouts are designed per project

There are no templates. The AI asks what kind of project it is and designs a
basic track list for it; the code applies the rules above. One
[example layout](../examples/layout-rock.json) is shown to the AI as a reference.

Multi-step tools report every step (`ok` / `error`); nothing is claimed as done
unless Studio Pro confirmed it. Renames and pan are not on Studio
Pro's undo stack: results include the previous value. Folder moves are one undo step.

## Guards

`fender_create_tracks` plans everything against the live song **first**
(`tools/layout/plan.util.ts`, pure and unit-tested). If anything is wrong it
lists every problem and creates nothing. It previews first and creates only
with the preview's `confirm` code:

| Code                      | When                                                                              |
| ------------------------- | --------------------------------------------------------------------------------- |
| validation error          | `type` missing or a part is not one lower-case word: nothing is guessed           |
| `NEEDS_INPUT`             | pan missing for a shared instrument+role; a track already holds the folder's name |
| `ALREADY_EXISTS`          | a resulting name is already in the song                                           |
| `INVALID_INPUT`           | the same name requested twice                                                     |
| `NEEDS_INPUT`             | a group already in the song (e.g. `guitar-lead`) not listed in `extend`           |
| `INVALID_INPUT`           | a new track would land out of the fixed order                                     |
| `NOT_FOUND` / `AMBIGUOUS` | `fender_update_track` on a missing or duplicated track                            |
