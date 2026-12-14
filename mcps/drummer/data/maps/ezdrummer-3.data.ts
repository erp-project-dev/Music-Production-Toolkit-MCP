import type { KitMap } from '../../types/kit.interface.ts';

/**
 * EZdrummer 3 standard layout (Main Room default), transcribed from Toontrack's
 * official layout and visually checked. Expansions and custom maps are not covered.
 */
export const EZDRUMMER_3: KitMap = {
  id: 'ezdrummer-3',
  name: 'Toontrack EZdrummer 3 (standard layout)',
  source: 'https://cdn.toontrack.com/app/uploads/pdf/EZD3_standard_layout.pdf',
  warning:
    'EZdrummer 3 standard layout (Main Room default). Expansions and custom maps are not covered: with another kit, pieces may sound different.',
  pitches: [
    { pitch: 36, piece: 'kick' },
    { pitch: 38, piece: 'snare' },
    { pitch: 40, piece: 'snare-rimshot' },
    { pitch: 37, piece: 'snare-sidestick' },
    { pitch: 33, piece: 'snare-edge' },
    { pitch: 48, piece: 'tom-1' },
    { pitch: 47, piece: 'tom-2' },
    { pitch: 45, piece: 'tom-3' },
    { pitch: 43, piece: 'floor-tom-1' },
    { pitch: 41, piece: 'floor-tom-2' },
    { pitch: 42, piece: 'hihat-closed' },
    { pitch: 22, piece: 'hihat-closed-edge' },
    { pitch: 24, piece: 'hihat-open-1' },
    { pitch: 46, piece: 'hihat-open-2' },
    { pitch: 25, piece: 'hihat-open-2' },
    { pitch: 26, piece: 'hihat-open-3' },
    { pitch: 44, piece: 'hihat-pedal' },
    { pitch: 23, piece: 'hihat-pedal-open' },
    { pitch: 51, piece: 'ride' },
    { pitch: 53, piece: 'ride-bell' },
    { pitch: 59, piece: 'ride-edge' },
    { pitch: 55, piece: 'crash-1' },
    { pitch: 49, piece: 'crash-2' },
    { pitch: 57, piece: 'crash-3' },
  ],
};
