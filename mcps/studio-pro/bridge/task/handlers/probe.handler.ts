// Development only: runs a command from inside the edit task (an editor
// context), to compare with the control surface. { category, name, args?, checkOnly }

mptRegister('command', (_context, op) => {
  const category = typeof op.category === 'string' ? op.category : '';
  const name = typeof op.name === 'string' ? op.name : '';
  if (!category || !name) return { error: 'category and name are required' };
  const cmds = Host.GUI.Commands;
  if (!cmds.findCommand(category, name)) return { error: `unknown command: ${category}/${name}` };
  const pairs = Array.isArray(op.args) ? op.args.filter((v: unknown) => typeof v === 'string' || typeof v === 'number') : null;
  const check = op.checkOnly !== false;
  const attrs = pairs && typeof Host.Attributes === 'function' ? Host.Attributes(pairs) : undefined;
  return { executed: !!cmds.interpretCommand(category, name, check, attrs), checkOnly: check, withArgs: !!attrs };
});
