// Input fields shared by several tools. No defaults on purpose: what the user
// did not specify must be asked, not guessed.
import { z } from 'zod';

export const panField = z.number().int().min(-100).max(100).describe('Pan: -100 hard left, 0 centre, 100 hard right');
