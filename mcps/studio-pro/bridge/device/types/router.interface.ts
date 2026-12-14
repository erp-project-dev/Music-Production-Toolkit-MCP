// The router's contracts: what a request is and what a handler looks like.

/** Arguments as they arrive from JSON: handlers check each one's type. */
type MpmArgs = { readonly [key: string]: unknown };

interface MpmContext {
  readonly component: PreSonus.ControlSurfaceComponent;
  readonly mailbox: MpmMailbox;
  readonly config: MpmBridgeConfig;
}

/** A bridge operation: returns a JSON-able result or mpmFail(...). */
type MpmHandler = (args: MpmArgs, ctx: MpmContext) => unknown;

interface MpmRequest {
  readonly id: string;
  readonly op: string;
  readonly args: MpmArgs;
}
