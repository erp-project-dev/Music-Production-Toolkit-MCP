# Changelog

One version for the whole repository. Each MCP's details are in its own
CHANGELOG; changes to `core/` are described here.

## 0.1.0

First version: one repository of independent MCPs.

- [studio-pro](mcps/studio-pro/CHANGELOG.md): tracks, tempo, markers, live MIDI read and write.
- [drummer](mcps/drummer/CHANGELOG.md): drum parts composed with pieces, mapped to the chosen plugin (EZdrummer 3, General MIDI).
- [bassist](mcps/bassist/CHANGELOG.md): bass lines in the chosen plugin's range, EZbass grooves.
- [keyboardist](mcps/keyboardist/CHANGELOG.md): keys parts, humanized by default.
- [audio-analysis](mcps/audio-analysis/CHANGELOG.md): audio to notes (drums with two models voting, bass, a synth line).
- [guitarist](mcps/guitarist/CHANGELOG.md): rhythm and lead guitar in the chosen tuning, checked on the fretboard with each chord's tab.
- [vocalist](mcps/vocalist/CHANGELOG.md): vocal melody ideas (lead, harmony, backing) for a voice type.
- [lyricist](mcps/lyricist/CHANGELOG.md): lyrics in any language as a block to copy, fitted to a melody on request.
- [suno](mcps/suno/CHANGELOG.md): a Suno prompt (title, style, exclude, tagged lyrics) checked against the model's limits.
- core: MCP contract and roles (daw, analyzer, musician, prompt), MIDI files, errors.
- `./install.sh`: the project's own Node and Python in `.runtime/`, kept in step with the repository on every run.
