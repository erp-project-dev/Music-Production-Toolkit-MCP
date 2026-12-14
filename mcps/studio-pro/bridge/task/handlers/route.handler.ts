// { channel, to }: sends a channel's output to another channel's input (a bus),
// through connectChannel, as Studio One's own "Add Bus for Selected Channels".

/** Console channels by label. Studio Pro 8 also lists an instrument track's
 *  note channel under the same label as its audio channel: keep the audio one. */
function mptChannels(context: HostTaskContext): { label: string; channel: HostConsoleChannel }[] {
  const root = context.functions ? context.functions.root : undefined;
  const env = root ? root.environment : undefined;
  const consoleObj = env?.find ? env.find('MixerConsole') : null;
  const list = consoleObj?.getChannelList ? consoleObj.getChannelList(1) : null;
  if (!list) return [];
  const n = typeof list.numChannels === 'number' ? list.numChannels : typeof list.count === 'number' ? list.count : 0;
  const all: { label: string; channel: HostConsoleChannel }[] = [];
  for (let i = 0; i < n; i++) {
    const ch = list.getChannel ? list.getChannel(i) : list.at ? list.at(i) : null;
    if (!ch) continue;
    const label = typeof ch.label === 'string' ? ch.label : typeof ch.name === 'string' ? ch.name : null;
    if (label !== null) all.push({ label: label, channel: ch });
  }
  const audio: { [label: string]: boolean } = {};
  for (const c of all) if (c.channel.mediaType === 'Audio') audio[c.label] = true;
  return all.filter((c) => !(c.channel.mediaType === 'Music' && audio[c.label]));
}

mptRegister('route', (context, op) => {
  const all = mptChannels(context);
  const src = all.filter((c) => c.label === op.channel);
  const dst = all.filter((c) => c.label === op.to);
  const root = context.functions ? context.functions.root : undefined;
  const devf = root?.createFunctions ? root.createFunctions('DeviceEditFunctions') : null;
  const from = src[0];
  const to = dst[0];
  if (src.length !== 1 || !from)
    return { error: src.length ? `channel name is ambiguous: ${op.channel}` : `no channel named ${op.channel}` };
  if (dst.length !== 1 || !to) return { error: dst.length ? `destination is ambiguous: ${op.to}` : `no channel named ${op.to}` };
  if (!devf?.connectChannel) return { error: 'connectChannel is not available' };
  if (!to.channel.input) return { error: `${op.to} has no input to route to` };
  devf.connectChannel(from.channel, to.channel.input);
  return { done: true };
});
