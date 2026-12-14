// The mailbox protocol, as Zod schemas: everything read from disk is checked
// here before use. Mirrors bridge/device/core/router.ts.
import { z } from 'zod';

export const StatusSchema = z.object({
  protocol: z.number(),
  session: z.string(),
  heartbeat: z.number().optional(),
  closed: z.boolean().optional(),
  ops: z.array(z.string()).optional(),
});
export type BridgeStatusFile = z.infer<typeof StatusSchema>;

export const ResponseSchema = z.discriminatedUnion('ok', [
  z.object({ id: z.string(), ok: z.literal(true), result: z.unknown(), session: z.string().optional(), ms: z.number().optional() }),
  z.object({ id: z.string(), ok: z.literal(false), error: z.string(), session: z.string().optional(), ms: z.number().optional() }),
]);
export type BridgeResponse = z.infer<typeof ResponseSchema>;
