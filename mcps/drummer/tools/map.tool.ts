import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { DRUMS_COMPOSITION } from '../data/composition.data.ts';
import { ANALYSIS_ROLES, KIT } from '../data/kit.data.ts';
import { MAPS } from '../data/maps.data.ts';
import { PIECES } from '../types/kit.interface.ts';
import { pitchOf } from '../utils/kit-map.util.ts';

export const mapTool = () =>
  defineTool({
    name: 'drums_map',
    title: 'Drummer: how to compose drums, the kit and the plugin maps',
    description:
      'Call it before composing drums: the drum composition criteria (role, principles, per section, what to avoid), the pieces the drummer plays (kick, snare, hi-hat openings, toms, ride, crashes), and the drum plugin maps it writes for, with the pitch of each piece in each. Compose with pieces; ask the user which drum plugin the MIDI is for. Read-only.',
    input: {},
    mutates: false,
    run: async () => ({
      askFirst: 'Which drum plugin is the MIDI for? Use its map; for a plugin not listed, gm (General MIDI, basic pieces).',
      composition: DRUMS_COMPOSITION,
      pieces: PIECES.map((id) => ({ id, ...KIT[id] })),
      maps: MAPS.map((m) => ({
        id: m.id,
        name: m.name,
        source: m.source,
        warning: m.warning,
        pitches: Object.fromEntries(
          PIECES.map((p) => {
            const found = pitchOf(m, p);
            return [p, found ? (found.played === p ? found.pitch : `${found.pitch} (as ${found.played})`) : null];
          }),
        ),
      })),
      fromAnalysis: ANALYSIS_ROLES,
      soundChecked: false,
    }),
  });
