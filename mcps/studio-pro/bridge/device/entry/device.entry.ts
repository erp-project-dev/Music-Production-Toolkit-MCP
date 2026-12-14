// Device half of the bridge: nothing to do. The doorbell is mapped natively in
// MpmSurface.xml and all work happens in the component (MpmComponent.ts).
include_file('resource://com.presonus.musicdevices/sdk/midiprotocol.js');
include_file('resource://com.presonus.musicdevices/sdk/controlsurfacedevice.js');

class MpmDevice extends PreSonus.ControlSurfaceDevice {}

function createMpmDevice(): MpmDevice {
  return new MpmDevice();
}
