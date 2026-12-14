// Small, safe helpers every handler uses.
//
// Two rules learned the hard way in Studio One:
//  1. Never `throw`: an exception, even a caught one, can pop a modal dialog.
//     Failures are values: mpmFail("...") and checked with mpmIsFail().
//  2. Never call a host member that might be missing. studio-host.d.ts marks
//     those optional, so the compiler makes us check first.

function mpmFail(message: unknown): MpmFailure {
  return { mpmError: String(message) };
}

function mpmIsFail(v: unknown): v is MpmFailure {
  return typeof v === 'object' && v !== null && 'mpmError' in v && typeof v.mpmError === 'string';
}

function mpmIsObject(v: unknown): v is object {
  return typeof v === 'object' && v !== null;
}

function mpmText(v: unknown): string | null {
  return typeof v === 'string' ? v : null;
}

/** Reads a host property; some host getters can fail, so never directly. */
function mpmGet<T extends object, K extends keyof T>(obj: T | null | undefined, key: K): T[K] | undefined {
  try {
    return obj ? obj[key] : undefined;
  } catch (_) {
    return undefined;
  }
}

function mpmNewId(): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += `00000000${Math.floor(Math.random() * 4294967296).toString(16)}`.slice(-8);
  return s;
}
