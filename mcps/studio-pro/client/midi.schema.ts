import { z } from 'zod';
export const liveNoteSchema = z.object({
  pitch: z.number().int().min(0).max(127),
  beat: z.number(),
  length: z.number().positive(),
  velocity: z.number().int().min(0).max(127),
  muted: z.boolean(),
  channel: z.number().nullable(),
  hostVelocity: z.number().min(0).max(1),
});
export const livePartSchema = z.object({
  part: z.number().int().positive(),
  name: z.string(),
  startBeat: z.number(),
  endBeat: z.number(),
  offset: z.number(),
  looped: z.boolean(),
  notes: z.array(liveNoteSchema),
});
export const liveStateSchema = z.object({ track: z.string(), outputPort: z.string().nullable(), parts: z.array(livePartSchema) });
export const liveSongSchema = z.object({ id: z.string(), title: z.string().nullable(), fileUrl: z.string().nullable() });
export const readLiveMidiSchema = z.object({ song: liveSongSchema, data: z.object({ state: liveStateSchema, stateJson: z.string() }) });
export const writeLiveMidiSchema = z.object({
  song: liveSongSchema,
  backupFile: z.string().nullable(),
  data: z.object({
    ok: z.boolean(),
    confirmed: z.boolean(),
    dryRun: z.boolean(),
    state: liveStateSchema,
    failure: z.string().nullable().optional(),
    rolledBack: z.boolean().optional(),
  }),
});

/** songSettings: transport parameters by name, each { value, text } or null. */
export const songSettingsSchema = z.record(z.string(), z.object({ value: z.unknown(), text: z.string().nullable() }).nullable());
