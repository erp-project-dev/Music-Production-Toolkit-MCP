# Drummer: development

- `data/kit.data.ts`: the pieces (`KIT`), with family, limb and the fallback
  used when a map lacks a piece; `ANALYSIS_ROLES` maps analysis roles to pieces.
- `data/maps/<plugin>.data.ts`: one map per drum plugin (pitch → piece, source,
  warning), listed in `data/maps.data.ts`.
- `utils/kit-map.util.ts` turns pieces into the chosen map's pitches;
  `utils/validate.util.ts` checks the pitches (grid, limbs, articulations,
  velocity policy); `utils/part.util.ts` does both for the tools.
- `data/composition.data.ts`: the drum composition criteria.

**Adding a plugin map:** transcribe its official layout into
`data/maps/<plugin>.data.ts` (one row per pitch; the first row of a piece is
the one written), add it to `MAPS`, and add a row to [maps.md](maps.md). Never
guess a pitch.

Tests use temporary files; no drum plugin is required. Run `npm test` at the
repository root.
