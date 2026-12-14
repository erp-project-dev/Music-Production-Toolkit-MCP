# Fender Studio Pro

MCP for **Fender Studio Pro 8** (formerly PreSonus Studio One), macOS only.
Tracks laid out by a naming convention, tempo, marker positions, and reading
and writing MIDI on live tracks of the open song. Notes composed elsewhere
(by a plugin or analyzer MCP) are written with `fender_write_midi`.

## Setup

Once, with Studio Pro closed:

```sh
node mcps/studio-pro/server.ts install   # --target "<profile>" to pick one
```

It copies the **MPM Bridge** device and the **MPM Track Edit** task into your
Studio Pro profile (`~/Library/Application Support/Fender/Studio Pro 8`).
Then add the device inside Studio Pro: [docs/setup.md](docs/setup.md).

## Docs

| Doc | What |
|---|---|
| [commands.md](docs/commands.md) | What you can ask, each tool and its inputs |
| [conventions.md](docs/conventions.md) | How tracks are named, ordered, grouped and checked |
| [live-midi.md](docs/live-midi.md) | Reading and writing notes on live tracks: flow and guards |
| [markers.md](docs/markers.md) | Reading markers, the bar-2 start |
| [setup.md](docs/setup.md) | Connecting the bridge inside Studio Pro |
| [development.md](docs/development.md) | How the bridge works |

## Credits

The bridge was written from scratch; the idea of a file mailbox woken by a MIDI
note comes from [fender-studio-mcp](https://github.com/b4blue/fender-studio-mcp)
and [studio-one-mcp](https://github.com/NeanderthalMan/studio-one-mcp), with thanks.
| [CHANGELOG.md](CHANGELOG.md) | Changes |
