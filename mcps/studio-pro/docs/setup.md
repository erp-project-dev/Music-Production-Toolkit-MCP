# Setup inside Studio Pro (by hand)

The installer only copies files. Connecting them inside Studio Pro is done by you,
once, because it changes Studio Pro's own settings.

`node mcps/studio-pro/server.ts install` copies the **MPM Bridge** device and the **MPM Track
Edit** task into your Studio Pro profile.

**How it connects.** The MCP server wakes the bridge with a MIDI note on a
port named `music-production-mcp`. That port is not a service you install: the
first MCP server to start (when you open Codex, Claude Code…) starts a small
background process that owns it. It stays while any AI client is open, even
when you close the one that started it, and quits by itself about 15 seconds
after the last one closes: nothing is left running. There is only one port however many AI
clients are open, and they can use Studio Pro at the same time: their requests
take turns. Studio Pro remembers the port **by name**, so you pick it once;
after that it connects by itself whenever the port is there.

## Once: connect the bridge

The port must exist while you do this, or Studio Pro has nothing to list:

1. **Open your AI client** (Codex, Claude Code…). This starts the MCP server and
   creates the port.
2. **Quit Studio Pro (⌘Q) and open it again.** It only finds new devices and
   ports when it starts.
3. **Settings → External Devices → Add… → music-production-mcp → MPM Bridge.**
4. **Receive From: `music-production-mcp`. Send To: None.** OK.
   If the list only shows *None*, the port does not exist yet: go back to step 1.
5. Open a song and ask your AI for *"Fender Studio status"*. It should answer
   with the song's name.

## Every time after that

Nothing to configure. Open your AI client, then Studio Pro, and work.
With the AI client closed the bridge simply waits; its settings are kept.

## If Studio Pro does not answer

- Studio Pro was opened before the AI client: quit and reopen Studio Pro.
- External Devices → MPM Bridge → Edit: Receive From must be
  `music-production-mcp`, not *None*.
- `node mcps/studio-pro/server.ts status` should show `device: true` and
  `task: true`; if not, run `node mcps/studio-pro/server.ts install` again.

After an update that says *re-run install*, run `node mcps/studio-pro/server.ts install` and
restart Studio Pro.

To remove: `node mcps/studio-pro/server.ts uninstall`, then delete MPM Bridge in External Devices.
