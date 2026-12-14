import { z } from 'zod';

export const liveMarkers = z.object({
  markers: z.array(z.object({ number: z.number().int().positive(), seconds: z.number(), position: z.string() })),
  complete: z.boolean(),
});
