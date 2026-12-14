import type { MapEntry } from './drums.interface.ts';

/** Every piece and articulation a drummer plays, named before any kit map. */
export const PIECES = [
  'kick',
  'snare',
  'snare-rimshot',
  'snare-sidestick',
  'snare-edge',
  'tom-1',
  'tom-2',
  'tom-3',
  'floor-tom-1',
  'floor-tom-2',
  'hihat-closed',
  'hihat-closed-edge',
  'hihat-open-1',
  'hihat-open-2',
  'hihat-open-3',
  'hihat-pedal',
  'hihat-pedal-open',
  'ride',
  'ride-bell',
  'ride-edge',
  'crash-1',
  'crash-2',
  'crash-3',
] as const;
export type PieceId = (typeof PIECES)[number];

/** What a piece is: for the limb and articulation checks, and what to play if a map lacks it. */
export interface PieceInfo extends Omit<MapEntry, 'pitch'> {
  /** The closest piece when a map does not have this one; none: it cannot be replaced. */
  fallback?: PieceId;
}

/** One kit's MIDI map: which pitch plays each piece. The first pitch of a piece is the one written. */
export interface KitMap {
  id: string;
  name: string;
  source: string;
  /** Said with every validation: how far the map can be trusted. */
  warning: string;
  pitches: readonly { pitch: number; piece: PieceId }[];
}

/** A drum note as the drummer composes it: a piece, not a pitch. */
export interface PieceNote {
  piece: PieceId;
  beat: number;
  length: number;
  velocity: number;
  role?: 'main' | 'fill' | 'ghost' | undefined;
  fillId?: string | undefined;
}
