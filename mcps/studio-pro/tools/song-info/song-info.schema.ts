import { z } from 'zod';

/** The file the MCP keeps next to the .song: what the DAW cannot tell. */
export const SONG_INFO_FILE = 'mpm-song.yml';

export const sectionSchema = z.object({
  name: z.string().min(1).max(60).describe('As the user calls it: intro, verse 1, chorus, solo…'),
  start: z.number().int().min(1).describe('First bar of the section (bar 1 = song start)'),
  end: z.number().int().min(1).describe('Last bar of the section, inclusive'),
});

/** What the user says about the song. */
export const songInfoSchema = z
  .object({
    song: z.string().min(1).max(120).describe('The song title'),
    description: z.string().max(1000).optional().describe('What the song is about'),
    genre: z.string().max(80).optional().describe('e.g. "progressive metal"'),
    key: z.string().max(30).optional().describe('e.g. "C minor"'),
    meter: z
      .string()
      .regex(/^\d{1,2}\/\d{1,2}$/)
      .optional()
      .describe('e.g. "4/4"'),
    sections: z.array(sectionSchema).max(200).describe('In song order, without overlaps'),
  })
  .superRefine((info, ctx) => {
    info.sections.forEach((s, i) => {
      if (s.end < s.start) ctx.addIssue({ code: 'custom', path: ['sections', i], message: `${s.name}: end is before start` });
      const prev = info.sections[i - 1];
      if (prev && s.start <= prev.end)
        ctx.addIssue({ code: 'custom', path: ['sections', i], message: `${s.name} overlaps ${prev.name} or is out of order` });
    });
  });
export type SongInfo = z.infer<typeof songInfoSchema>;

/** The file: the info plus when it last changed (set by the MCP). */
export const fileSchema = z.object({ ...songInfoSchema.shape, lastUpdate: z.string() });
