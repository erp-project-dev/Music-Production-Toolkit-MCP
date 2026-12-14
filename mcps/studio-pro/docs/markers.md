# Markers and the song start

## Reading markers

`fender_list_markers` reads marker recall slots 1–20 from the open song: the
position of each one in seconds and bars. Studio Pro does not expose marker
names this way. `complete` is false when slot 20 is occupied. It needs stopped
playback and recording and a Bars transport display; it recalls each marker,
then puts the cursor back where it was.

## Creating markers: not available

Studio Pro 8 offers no reliable way to create a named marker from a script:

- `Marker / Insert Named` run from the control surface crashes Studio Pro.
- Run from an edit task it does not crash, but it inserts at the cursor the
  editor sees, which does not follow a cursor moved by the script.

So markers are placed by hand in Studio Pro. The tool was removed rather than
left half working.

## Start on bar 2

The recommended start is **bar 2**, leaving bar 1 empty as a lead-in. It is
common practice in professional sessions:

- An export from the song start begins in silence, not on the first hit: no
  abrupt or clipped start in the rendered audio.
- There is room for pickup notes, a count-in, and plugin latency or reverb
  pre-delay before the downbeat.
- A fade-in or an edit before the first downbeat remains possible.

`fender_read_midi` returns this start as
`songStart` (bar 2, in beats from the time signature; `null` if it cannot be
read), so a new part with no bar named starts there. A bar the user names wins.
