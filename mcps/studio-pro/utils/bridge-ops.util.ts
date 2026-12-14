/**
 * The operations this version of the bridge registers (bridge/device/handlers).
 * status.json lists what the INSTALLED bridge has; any missing op means it is
 * older than this server. test/studio-bridge.test.ts keeps this list in sync.
 */
export const BRIDGE_OPS: readonly string[] = [
  'addBus',
  'addInstrumentTrack',
  'addTrack',
  'channels',
  'commandInfo',
  'commandWithArgs',
  'listTracks',
  'markers',
  'moveToFolder',
  'ping',
  'probe',
  'probeTaskCommand',
  'readMidi',
  'routeToBus',
  'setName',
  'setPan',
  'setTempo',
  'song',
  'songSettings',
  'writeMidi',
];
