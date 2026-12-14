import type { KitMap } from '../types/kit.interface.ts';

import { EZDRUMMER_3 } from './maps/ezdrummer-3.data.ts';
import { GM } from './maps/gm.data.ts';

/**
 * The kit maps the drummer writes for. A new drum plugin is one more file in
 * maps/ from its official layout, never guessed.
 */
export const MAPS = [GM, EZDRUMMER_3] as const satisfies readonly KitMap[];
export const MAP_IDS = MAPS.map((m) => m.id) as [string, ...string[]];
