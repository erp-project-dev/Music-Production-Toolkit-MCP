# Changelog: Drummer

Sections are versions of this MCP (its package.json), not of the project. The project's releases: [CHANGELOG](../../CHANGELOG.md).

## 0.1.0

- Drum parts composed with pieces, written for the plugin the user chooses:
  EZdrummer 3 (standard layout) or General MIDI. A piece a map lacks plays as
  the closest one, and the result says so.
- Drum composition criteria; drum roles from an audio analysis map to pieces.
- Reference grooves from the user's MIDI folder (`MPM_GROOVES_DIR`).
- Validation: pieces in the map, grid, limbs, articulations, velocity policy.
- MIDI files: read (with piece names), create, and edit a range into a new file with a backup.
