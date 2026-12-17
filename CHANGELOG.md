# Changelog

Releases of the project (root `package.json`). Like packages in an npm
monorepo, each MCP has its own version (its `package.json`) and its own
CHANGELOG with the details. A release lists the MCPs that changed in it, with
the version each one reached, and describes here the changes to `core/` and
to the web page (`site/`).

## 0.1.0

First version: one repository of independent MCPs.

- [studio-pro 0.1.0](mcps/studio-pro/CHANGELOG.md): tracks, tempo, markers, live MIDI read and write.
- [drummer 0.1.0](mcps/drummer/CHANGELOG.md): drum parts composed with pieces, mapped to the chosen plugin (EZdrummer 3, General MIDI).
- [bassist 0.1.0](mcps/bassist/CHANGELOG.md): bass lines in the chosen plugin's range, EZbass grooves.
- [keyboardist 0.1.0](mcps/keyboardist/CHANGELOG.md): keys parts, humanized by default.
- [audio-analysis 0.1.0](mcps/audio-analysis/CHANGELOG.md): audio to notes (drums with two models voting, bass, a synth line).
- [guitarist 0.1.0](mcps/guitarist/CHANGELOG.md): rhythm and lead guitar in the chosen tuning, checked on the fretboard with each chord's tab.
- [vocalist 0.1.0](mcps/vocalist/CHANGELOG.md): vocal melody ideas (lead, harmony, backing) for a voice type.
- [lyricist 0.1.0](mcps/lyricist/CHANGELOG.md): lyrics in any language as a block to copy, fitted to a melody on request.
- [suno 0.1.0](mcps/suno/CHANGELOG.md): a Suno prompt (title, style, exclude, tagged lyrics) checked against the model's limits.
- core: MCP contract and roles (daw, analyzer, musician, prompt), MIDI files, errors, `./install.sh`.
