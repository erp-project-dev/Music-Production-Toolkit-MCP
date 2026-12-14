# Suno commands

Ask your AI in your own words; it picks the tool. Before building the prompt it
asks which Suno model you use, the style and the title.

| You ask | Tool | What happens |
|---|---|---|
| "What does Suno need?" | `suno_map` | The fields, the style guide, the section tags and the limits per model |
| "Make the Suno prompt for this song" | `suno_prompt` | Title, style, exclude and lyrics with tags, each ready to copy; what to cut if a field is too long |

## Inputs

| Tool | Inputs |
|---|---|
| `suno_map` | None |
| `suno_prompt` | `model` (`v6`, `v5.5`, `v5`, `v4.5`, `v4`), `title`, `style` (English), `instrumental`; optional `exclude`, `lyrics` (a `[Label]` block), `structure` ([{ `name`, `cue` }] in song order, sung or not) |

With `structure`, each part without lyrics (intro, solo…) becomes a tag alone
in its place, with its cue: `[Guitar Solo: neoclassical harmonic minor shred]`.
