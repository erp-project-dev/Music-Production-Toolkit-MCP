import { z } from 'zod';

export const tempoResult = z.object({ before: z.number(), after: z.number() });
