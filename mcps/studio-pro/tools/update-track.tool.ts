import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../types/bridge.interface.ts';
import type { Step } from '../types/step.interface.ts';
import { nameField } from '../utils/naming.util.ts';

import { panField } from './fields.schema.ts';
import { assertNameFree, assertTrackExists, currentTracks } from './guards.util.ts';
import { applyStyle, report } from './track-steps.util.ts';

export const updateTrackTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_update_track',
    title: 'Fender Studio: update track',
    description:
      "Rename (by the naming convention, e.g. guitar-riff-left), or pan ONE existing track. Refuses a track that does not exist or is ambiguous, and a new name already in use. Not on Studio Pro's undo stack: the result includes the previous values.",
    input: {
      track: z.string().min(1).describe('Current track name, exactly as fender_list_tracks shows it'),
      name: nameField.optional(),
      pan: panField.optional(),
    },
    mutates: true,
    async run({ track, name, pan }) {
      const tracks = await currentTracks(bridge);
      assertTrackExists(tracks, track);
      if (name && name !== track) assertNameFree(tracks, name);
      const steps: Step[] = [];
      const final = await applyStyle(bridge, steps, track, { name, pan });
      return report(final, steps);
    },
  });
