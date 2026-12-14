// Read-only diagnostics for development (not an MCP tool): what Studio Pro
// really exposes, so constants and command arguments are checked, not guessed.
// { params?: [name…], commands?: [[category, name, [argName, value, …]?]…] }
// Commands are only asked with checkOnly = true: nothing is executed.

function mpmProbeEnum(v: unknown): { [key: string]: unknown } | string {
  if (!mpmIsObject(v)) return typeof v;
  const out: { [key: string]: unknown } = {};
  for (const k in v) {
    const value = (v as { [key: string]: unknown })[k];
    out[k] = typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean' ? value : typeof value;
  }
  return out;
}

mpmRegister('probe', (args) => {
  const tp = mpmTransportPanel();
  const params: { [name: string]: unknown } = {};
  const names = Array.isArray(args.params) ? args.params : [];
  for (const n of names) {
    if (typeof n !== 'string') continue;
    const p = tp?.findParameter ? tp.findParameter(n) : null;
    params[n] = p
      ? { value: mpmGet(p, 'value') ?? null, string: p.string === undefined || p.string === null ? null : String(p.string) }
      : null;
  }
  const cmds = Host.GUI.Commands;
  const commands: unknown[] = [];
  const list = Array.isArray(args.commands) ? args.commands : [];
  for (const c of list) {
    if (!Array.isArray(c) || typeof c[0] !== 'string' || typeof c[1] !== 'string') continue;
    const category = c[0],
      name = c[1];
    const pairs = Array.isArray(c[2]) ? c[2].filter((v: unknown) => typeof v === 'string' || typeof v === 'number') : null;
    const found = !!cmds.findCommand(category, name);
    const bare = found ? !!cmds.interpretCommand(category, name, true) : null;
    const withArgs =
      found && pairs && typeof Host.Attributes === 'function'
        ? !!cmds.interpretCommand(category, name, true, Host.Attributes(pairs))
        : null;
    commands.push({ category: category, name: name, found: found, checkOnly: bare, checkOnlyWithArgs: withArgs });
  }
  return {
    transportPanel: !!tp,
    timeFormat: typeof PreSonus === 'object' && PreSonus ? mpmProbeEnum(PreSonus.TimeFormat) : 'no PreSonus',
    attributes: typeof Host.Attributes,
    attributesSample: typeof Host.Attributes === 'function' ? mpmProbeEnum(Host.Attributes(['Bar', 1, 'Key', 'Cm'])) : null,
    params: params,
    commands: commands,
  };
});

// { category, name, args?, checkOnly }: the same command, run from the edit task.
mpmRegister('probeTaskCommand', (args, ctx) =>
  mpmFirstResult(
    mpmRunTask(ctx, [{ op: 'command', category: args.category, name: args.name, args: args.args, checkOnly: args.checkOnly !== false }]),
  ),
);
