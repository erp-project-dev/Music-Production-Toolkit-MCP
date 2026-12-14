# Lyricist commands

Ask your AI in your own words; it picks the tool. Before writing it asks the
language, the structure and the theme.

| You ask | Tool | What happens |
|---|---|---|
| "Write the lyrics of this song" | `lyrics_map` → `lyrics_format` | Writes them with the criteria and returns the block ready to copy |
| "Fit the lyrics to this melody" (a .mid, or its notes) | `lyrics_fit` | One syllable per note, phrase by phrase: what fits, what is too long or too short, each syllable with its note |

## The block

```
[Verse I]
first line
second line

[Chorus]
the hook
```

## Inputs

| Tool | Inputs |
|---|---|
| `lyrics_map` | None |
| `lyrics_format` | `sections`: [{ `label`, `lines` }] in song order |
| `lyrics_fit` | `sections` with the lines split into sung syllables (`som-bras del a-yer`; `_` holds a syllable over one more note), `melody`: `{ notes }` or `{ path, trackIndex }` |

Each line goes to the next phrase of the melody (notes separated by silence).
