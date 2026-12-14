import type { KitMap } from '../../types/kit.interface.ts';

/**
 * General MIDI percussion (channel 10), the standard most drum plugins follow
 * for the basic pieces. Articulations beyond it (hi-hat openings, edges) fall
 * back to the nearest piece, and the result says so.
 */
export const GM: KitMap = {
  id: 'gm',
  name: 'General MIDI drums',
  source: 'General MIDI Level 1 percussion key map (MIDI Manufacturers Association)',
  warning:
    'General MIDI map: basic pieces only. Most drum plugins follow it, but check the loaded kit: 40 is "Electric Snare" in GM and a rimshot in many kits.',
  pitches: [
    { pitch: 36, piece: 'kick' },
    { pitch: 35, piece: 'kick' },
    { pitch: 38, piece: 'snare' },
    { pitch: 40, piece: 'snare-rimshot' },
    { pitch: 37, piece: 'snare-sidestick' },
    { pitch: 48, piece: 'tom-1' },
    { pitch: 47, piece: 'tom-2' },
    { pitch: 45, piece: 'tom-3' },
    { pitch: 43, piece: 'floor-tom-1' },
    { pitch: 41, piece: 'floor-tom-2' },
    { pitch: 42, piece: 'hihat-closed' },
    { pitch: 46, piece: 'hihat-open-2' },
    { pitch: 44, piece: 'hihat-pedal' },
    { pitch: 51, piece: 'ride' },
    { pitch: 53, piece: 'ride-bell' },
    { pitch: 49, piece: 'crash-1' },
    { pitch: 57, piece: 'crash-2' },
  ],
};
