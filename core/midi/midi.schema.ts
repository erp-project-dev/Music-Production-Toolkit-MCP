import { z } from 'zod';

/** Input fields every MIDI-writing tool shares. Instruments extend them. */
export const beatField = z.number().min(0).max(10_000_000);
export const midiNoteField = z.object({
  pitch: z.number().int().min(0).max(127),
  beat: beatField,
  length: z.number().positive().max(1_000_000),
  velocity: z.number().int().min(1).max(127),
});
export const gridField = z
  .object({
    division: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(4),
      z.literal(8),
      z.literal(16),
      z.literal(32),
      z.literal(64),
      z.literal(128),
    ]),
    triplet: z.boolean(),
  })
  .describe('Exact grid: e.g. division 32, triplet false = 0.125 quarter-note beats. No temporal humanization.');
export const timelineField = z
  .object({
    tempos: z
      .array(z.object({ beat: beatField, bpm: z.number().min(4).max(1000) }))
      .min(1)
      .max(1000),
    meters: z
      .array(
        z.object({
          beat: beatField,
          numerator: z.number().int().min(1).max(255),
          denominator: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(8), z.literal(16), z.literal(32), z.literal(64)]),
        }),
      )
      .min(1)
      .max(1000),
  })
  .describe('Complete requested tempo and meter maps, both starting at beat 0. Take them from the song, never from another project.');

/** ezxxx_write_midi inputs beyond notes and grid: create a file, or replace a range into a new one. */
export const midiFileFields = {
  operation: z.enum(['create', 'replace-range']),
  outputPath: z
    .string()
    .min(1)
    .optional()
    .describe(
      'A new .mid path the user gave. Omit it to save in ~/Music/music-production-mcp/<mcp>/; existing files are never overwritten.',
    ),
  name: z.string().min(1).max(100).optional().describe('File name for the default folder when outputPath is omitted, e.g. "verse groove".'),
  channel: z.number().int().min(1).max(16).describe('Explicit MIDI channel, numbered 1–16.'),
  ppq: z
    .number()
    .int()
    .min(24)
    .max(32767)
    .optional()
    .describe('Required for create; edits keep the source PPQ. Must represent every requested position exactly.'),
  timeline: timelineField
    .optional()
    .describe('Required for create. Edits preserve the complete source timeline and reject replacement timeline input.'),
  inputPath: z.string().min(1).optional(),
  expectedSha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional()
    .describe('Required for replace-range: current source hash returned by read_midi.'),
  trackIndex: z.number().int().min(0).optional().describe('Required for replace-range; explicit zero-based MIDI track index.'),
  replaceRange: z.object({ startBeat: z.number().min(0), endBeat: z.number().positive() }).optional(),
  dryRun: z.boolean().optional(),
};
