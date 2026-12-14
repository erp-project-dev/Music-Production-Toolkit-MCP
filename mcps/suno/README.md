# Suno

MCP that prepares a prompt for Suno from what the song already has: the lyrics
(a `[Label]` block, in any language), the structure and the style. It returns
the fields Suno asks for (title, style in English, styles to exclude, lyrics
with Suno's section tags), each ready to copy, and checks them against the
limits of the Suno model you choose.

It calls no service: you paste the fields into Suno. No setup.

The limits are not published by Suno; they follow the API references of the
services that wrap it, and live in [data/models.data.ts](data/models.data.ts).

## Docs

| Doc | What |
|---|---|
| [commands.md](docs/commands.md) | What you can ask, each tool and its inputs |
| [CHANGELOG.md](CHANGELOG.md) | Changes |
