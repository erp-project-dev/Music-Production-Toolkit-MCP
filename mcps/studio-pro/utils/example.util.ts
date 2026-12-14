// The example layout shown to the AI in fender_create_tracks' description: a
// reference for designing a basic layout, never applied as is.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { packageRoot } from '@mpm/core/mcp/package.util.ts';

import { type Template, TemplateSchema } from '../tools/layout/track.schema.ts';

import { trackName } from './naming.util.ts';

export const EXAMPLE_FILE = join(packageRoot(import.meta.url), 'examples', 'layout-rock.json');

export function loadExample(file = EXAMPLE_FILE): Template {
  return TemplateSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

/** The example as one line of track names, for the tool description. */
export function exampleLine(): string {
  try {
    return loadExample()
      .tracks.map((t) => `${trackName(t.instrument, t.role ?? null, t.side ?? null)} (${t.type})`)
      .join(', ');
  } catch {
    return 'drums (instrument), bass (audio-mono), guitar-riff-left, guitar-riff-right, guitar-lead, vocal-lead (audio-mono)';
  }
}
