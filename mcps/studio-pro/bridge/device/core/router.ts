// The router: handlers register by name; on each doorbell the router reads a
// request from the mailbox, validates it, calls the handler, writes the reply.

const kMpmProtocol = 1;
const MpmHandlers: { [op: string]: MpmHandler } = {};

function mpmRegister(op: string, fn: MpmHandler): void {
  MpmHandlers[op] = fn;
}

function mpmAsRequest(v: unknown): MpmRequest | null {
  if (!mpmIsObject(v) || !('id' in v) || typeof v.id !== 'string' || !('op' in v) || typeof v.op !== 'string') return null;
  const args = 'args' in v && mpmIsObject(v.args) && !Array.isArray(v.args) ? (v.args as MpmArgs) : {};
  return { id: v.id, op: v.op, args: args };
}

class MpmRouter {
  private readonly mailbox: MpmMailbox;
  private readonly ctx: MpmContext;
  private readonly session = mpmNewId();
  private lastId: string | null = null;

  constructor(config: MpmBridgeConfig, component: PreSonus.ControlSurfaceComponent) {
    this.mailbox = new MpmMailbox(config.mailbox);
    this.ctx = { component: component, mailbox: this.mailbox, config: config };
    this.writeStatus(false);
  }

  private writeStatus(closed: boolean): void {
    this.mailbox.write('status.json', {
      protocol: kMpmProtocol,
      session: this.session,
      heartbeat: Date.now(),
      closed: closed,
      ops: Object.keys(MpmHandlers),
    });
  }

  close(): void {
    try {
      this.writeStatus(true);
    } catch (_) {
      /* closing anyway */
    }
  }

  tick(): void {
    const started = Date.now();
    this.writeStatus(false);
    const req = mpmAsRequest(this.mailbox.read('request.json'));
    // Each id is answered once, so repeated doorbells are harmless.
    if (!req || req.id === this.lastId) return;
    this.lastId = req.id;
    let result: unknown;
    try {
      result = this.dispatch(req.op, req.args);
    } catch (e) {
      result = mpmFail(e instanceof Error ? e.message : e); // plain-JS bugs only
    }
    const ms = Date.now() - started;
    this.mailbox.write(
      'response.json',
      mpmIsFail(result)
        ? { id: req.id, session: this.session, ok: false, error: result.mpmError, ms: ms }
        : { id: req.id, session: this.session, ok: true, result: result === undefined ? null : result, ms: ms },
    );
  }

  dispatch(op: string, args: MpmArgs): unknown {
    const handler = Object.prototype.hasOwnProperty.call(MpmHandlers, op) ? MpmHandlers[op] : undefined;
    return handler ? handler(args, this.ctx) : mpmFail(`unknown op: ${op}`);
  }
}
