import type { PieceId, PieceInfo } from '../types/kit.interface.ts';

const p = (piece: string, articulation: string, family: PieceInfo['family'], limb: PieceInfo['limb'], fallback?: PieceId): PieceInfo => ({
  piece,
  articulation,
  family,
  limb,
  ...(fallback ? { fallback } : {}),
});

/** The drummer's kit, before any map. A fallback is only used when the chosen map lacks the piece, and is always reported. */
export const KIT: Readonly<Record<PieceId, PieceInfo>> = {
  kick: p('Kick', 'Hit', 'kick', 'foot'),
  snare: p('Snare', 'Center', 'snare', 'hand'),
  'snare-rimshot': p('Snare', 'Rimshot', 'snare', 'hand', 'snare'),
  'snare-sidestick': p('Snare', 'Sidestick', 'snare', 'hand'),
  'snare-edge': p('Snare', 'Edge', 'snare', 'hand', 'snare'),
  'tom-1': p('Racktom 1', 'Center', 'tom', 'hand', 'tom-2'),
  'tom-2': p('Racktom 2', 'Center', 'tom', 'hand', 'tom-3'),
  'tom-3': p('Racktom 3', 'Center', 'tom', 'hand', 'tom-2'),
  'floor-tom-1': p('Floortom 1', 'Center', 'tom', 'hand', 'floor-tom-2'),
  'floor-tom-2': p('Floortom 2', 'Center', 'tom', 'hand', 'floor-tom-1'),
  'hihat-closed': p('Hi-hat', 'Closed Tip', 'hi-hat', 'hand'),
  'hihat-closed-edge': p('Hi-hat', 'Closed Edge', 'hi-hat', 'hand', 'hihat-closed'),
  'hihat-open-1': p('Hi-hat', 'Open 1 (slightly)', 'hi-hat', 'hand', 'hihat-open-2'),
  'hihat-open-2': p('Hi-hat', 'Open 2 (half)', 'hi-hat', 'hand'),
  'hihat-open-3': p('Hi-hat', 'Open 3 (fully)', 'hi-hat', 'hand', 'hihat-open-2'),
  'hihat-pedal': p('Hi-hat', 'Pedal Closed', 'hi-hat', 'foot'),
  'hihat-pedal-open': p('Hi-hat', 'Pedal Open', 'hi-hat', 'foot', 'hihat-pedal'),
  ride: p('Ride', 'Bow Tip', 'cymbal', 'hand'),
  'ride-bell': p('Ride', 'Bell', 'cymbal', 'hand', 'ride'),
  'ride-edge': p('Ride', 'Edge', 'cymbal', 'hand', 'ride'),
  'crash-1': p('Crash 1', 'Crash', 'cymbal', 'hand'),
  'crash-2': p('Crash 2', 'Crash', 'cymbal', 'hand', 'crash-1'),
  'crash-3': p('Crash 3', 'Crash', 'cymbal', 'hand', 'crash-2'),
};

/** Drum roles returned by an audio analysis, to pieces of this kit. */
export const ANALYSIS_ROLES: Readonly<Record<string, PieceId>> = {
  kick: 'kick',
  snare: 'snare',
  hihat: 'hihat-closed',
  ride: 'ride',
  crash: 'crash-1',
  tom: 'tom-3',
};
