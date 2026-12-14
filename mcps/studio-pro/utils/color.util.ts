import { MpmError } from '@mpm/core/errors/mpm.error.ts';

const HEX = /^#?([0-9a-f]{6})$/i;

// Studio Pro stores colours as 0xAABBGGRR (blue in the high byte), for tracks
// and mixer channels alike. Checked live: a colour written as 0xAARRGGBB showed
// with red and blue swapped. These two convert between that and "#rrggbb".

/** "#rrggbb" → Studio Pro's opaque colour (ABGR) as a signed 32-bit int. */
export function hexToArgb(hex: string): number {
  const m = HEX.exec(hex.trim());
  if (!m?.[1]) throw new MpmError('INVALID_INPUT', `colour must be "#rrggbb", got "${hex}"`);
  const rgb = parseInt(m[1], 16);
  const abgr = ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff);
  return 0xff000000 | abgr | 0;
}

/** Studio Pro's colour (ABGR, signed or unsigned) → "#rrggbb", alpha dropped. */
export function argbToHex(argb: number): string {
  const v = (argb >>> 0) & 0xffffff;
  const rgb = ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
  return `#${rgb.toString(16).padStart(6, '0')}`;
}
