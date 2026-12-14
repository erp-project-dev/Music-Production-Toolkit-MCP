// The naming convention.
//
//   track   instrument[-role][-side | -n]      guitar-riff-left, guitar-lead-2, bass
//   folder  instrument[-role]                  guitar-riff (only when 2+ tracks of it)
//   bus     bus-instrument-role                bus-guitar-riff (only when 2+ tracks of it)
//
// Lower case, words joined by "-". Each part is one word, so a name can be
// read back into its parts.
import { z } from 'zod';

import type { Side } from '../types/layout.interface.ts';

const WORD = /^[a-z][a-z0-9]*$/;
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export const wordField = z
  .string()
  .regex(WORD, 'one lower-case word: letters and digits, starting with a letter (e.g. guitar, riff, pad2)');
export const nameField = z.string().regex(NAME, 'lower-case words joined by "-" (e.g. guitar-riff-left)');

export function trackName(instrument: string, role: string | null, suffix: Side | number | null): string {
  return [instrument, role, suffix].filter((p) => p !== null && p !== '').join('-');
}

export const folderName = (instrument: string, role: string | null): string => trackName(instrument, role, null);

export const busName = (instrument: string, role: string): string => `bus-${instrument}-${role}`;

/** Does an existing track name belong to this instrument (and role)? */
export function belongsTo(name: string, instrument: string, role?: string): boolean {
  const base = role ? `${instrument}-${role}` : instrument;
  return name === base || name.startsWith(`${base}-`);
}

/** Reads a track name back into its parts; null if it does not follow the convention. */
export function parseTrackName(name: string): { instrument: string; role: string | null } | null {
  if (!NAME.test(name) || name.startsWith('bus-')) return null;
  const [instrument, second] = name.split('-');
  if (!instrument) return null;
  const isSuffix = (p: string | undefined) => p === undefined || p === 'left' || p === 'right' || /^\d+$/.test(p);
  return { instrument, role: isSuffix(second) ? null : (second ?? null) };
}

/** Reads a bus name (bus-instrument-role) back into its parts. */
export function parseBusName(name: string): { instrument: string; role: string } | null {
  const m = /^bus-([a-z][a-z0-9]*)-([a-z][a-z0-9]*)$/.exec(name);
  return m?.[1] && m[2] ? { instrument: m[1], role: m[2] } : null;
}
