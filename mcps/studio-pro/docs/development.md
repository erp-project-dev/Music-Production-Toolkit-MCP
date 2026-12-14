# Fender Studio Pro: development

## How it works

Studio Pro has no remote API. Its scripts cannot open sockets or run timers, so:

```
MCP server ──request.json──▶ mailbox folder ◀──▶ MPM Bridge (script inside Studio Pro)
           └──MIDI note 119 (doorbell) ─────────▶ wakes the bridge
```

- A track's name and colour are read-only to scripts; its mixer channel's are
  writable and rename/recolour the track.
- Moving tracks into folders is only possible from an _edit task_, so the
  bridge runs its own task (`Track/MPM Track Edit`).
- Inside Studio Pro, never `throw` and never call a host member without checking
  it exists: either pops a modal dialog that blocks Studio Pro.

## Layout

```
index.ts                  the MCP's identity (version, tools, setup)
tools/                    one file per MCP tool
  index.ts                the list of tools
  *.tool.ts               fender_status, fender_update_track, layout/create-tracks.tool.ts, …
  fields.schema.ts        input fields shared by tools
  track-steps.util.ts     run a step, record whether Studio Pro confirmed it
  guards.util.ts          checks against the live song before any change
client/                   Node side, talks to the bridge
  bridge.client.ts        takes the mailbox lock, writes request.json, rings, waits for response.json
  doorbell.client.ts      rings the bridge through the doorbell daemon (starts it if none runs)
  doorbell.daemon.ts      one per user: owns the MIDI port, for every MCP server at once
  doorbell.config.ts      port name, note and socket, shared by both
  protocol.schema.ts      Zod schemas of the mailbox files
setup/                    CLI only: install / uninstall / status
  installer.ts            copies the bridge into the Studio Pro profile
  bridge-bundle.ts        bundles bridge sources into the files Studio Pro loads
  paths.ts                profile and mailbox locations
types/*.interface.ts      Bridge, Step…
utils/color.util.ts       #rrggbb ↔ Studio's signed colour (stored as ABGR)
bridge/                   runs INSIDE Studio Pro (TypeScript, bundled at install)
  types/studio-host.d.ts  interfaces of Studio Pro's script API
  device/                 the MPM Bridge (control surface)
    entry/                component.entry.ts, device.entry.ts
    core/                 result (no-throw helpers), studio.util (song, tracks,
                          mixer), mailbox (JSON files), router (op → handler)
    handlers/*.handler.ts system, tracks, channels, folders
    types/*.interface.ts
  task/                   the MPM Track Edit task (what a surface can't do)
    entry/ core/ handlers/*.handler.ts types/
__tests__/                unit tests + a fake Studio Pro running the bundled bridge
```

Why the bridge has a mailbox, a router and handlers: Studio Pro scripts can't
receive network calls, so requests arrive as files (**mailbox**); the
**router** picks the **handler** for each request by name. Adding an operation
never touches the mailbox or the router.

## Adding an operation

1. `bridge/device/handlers/<domain>.handler.ts`: `mpmRegister("op", (args, ctx) => …)`
   (new files in `handlers/` are bundled automatically).
2. `tools/<name>.tool.ts` calling `bridge.call("op", …)`, listed in `tools/index.ts`.
3. `__tests__/helpers/fake-studio.ts` + a test.
4. Check on a scratch song in the real Studio Pro.

## Not yet verified in a real Studio Pro

Not yet verified in a real Studio Pro: the pan scale (`kPan`, 0..1), `Add Bus
Channel`, routing (`connectChannel`), tempo and marker operations. They are covered by tests against a fake.
