import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { beatToBar, type MidiNote, type Timeline } from '@mpm/core/midi/midi-file.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

export interface Section {
  label: string;
  lines: readonly string[];
}

/** A line as written: syllable marks ("-", "_") removed, spaces tidied. */
export function plainLine(line: string): string {
  return line
    .split(/\s+/)
    .filter((w) => w && !/^_+$/.test(w))
    .map((w) => w.replace(/(\p{L})-(?=\p{L})/gu, '$1'))
    .join(' ');
}

/** The block to copy: [Label], its lines, a blank line between sections. */
export function lyricsBlock(sections: readonly Section[]): { block: string; warnings: string[] } {
  const warnings: string[] = [];
  const seen = new Map<string, string>();
  const parts = sections.map((s) => {
    const lines = s.lines.map(plainLine);
    const text = lines.join('\n');
    const before = seen.get(s.label);
    if (before !== undefined && before !== text) warnings.push(`${s.label} is not the same every time it repeats.`);
    seen.set(s.label, text);
    if (lines.some((l) => !l.trim())) warnings.push(`${s.label} has an empty line.`);
    return `[${s.label}]\n${text}`;
  });
  return { block: parts.join('\n\n'), warnings };
}

/** The syllables of a line, as the AI split them; "_" extends the previous one. */
export function syllables(line: string): string[] {
  const out: string[] = [];
  for (const word of line.split(/\s+/).filter(Boolean)) {
    if (/^_+$/.test(word)) {
      for (let i = 0; i < word.length; i++) out.push('_');
      continue;
    }
    out.push(...word.split('-').filter(Boolean));
  }
  return out;
}

/** Phrases of a melody: notes separated by any silence. */
export function phrases(notes: readonly MidiNote[]): MidiNote[][] {
  const sorted = [...notes].sort((a, b) => a.beat - b.beat);
  const out: MidiNote[][] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const n of sorted) {
    if (n.beat < end - 1e-6) throw new MpmError('INVALID_INPUT', `The melody has two notes at once at beat ${n.beat}: give one line only.`);
    const last = out.at(-1);
    if (!last || n.beat > end + 1e-6) out.push([n]);
    else last.push(n);
    end = n.beat + n.length;
  }
  return out;
}

const where = (beat: number, meters: Timeline['meters'] | null) => {
  if (!meters?.length) return { beat };
  const { bar, beatInBar } = beatToBar(beat, meters);
  return { beat, bar, beatInBar };
};

/** Each line on the next phrase: syllables against notes. */
export function fitLyrics(sections: readonly Section[], notes: readonly MidiNote[], meters: Timeline['meters'] | null) {
  const melody = phrases(notes);
  const lines = sections.flatMap((s) => s.lines.map((line, i) => ({ section: s.label, number: i + 1, line })));
  const fitted = lines.map((l, i) => {
    const phrase = melody[i];
    const syl = syllables(l.line);
    if (!phrase) return { ...l, syllables: syl.length, notes: 0, fits: false, problem: 'No phrase of the melody is left for this line.' };
    const diff = syl.length - phrase.length;
    const first = phrase[0] as MidiNote;
    return {
      ...l,
      at: where(first.beat, meters),
      syllables: syl.length,
      notes: phrase.length,
      fits: diff === 0,
      ...(diff ? { problem: diff > 0 ? `${diff} syllable(s) too many` : `${-diff} syllable(s) missing` } : {}),
      sung: phrase.map((n, j) => ({ syllable: syl[j] ?? null, note: noteName(n.pitch), beat: n.beat })),
    };
  });
  const unsung = melody.slice(lines.length).map((p) => ({ at: where((p[0] as MidiNote).beat, meters), notes: p.length }));
  return {
    fits: fitted.every((f) => f.fits) && !unsung.length,
    phrases: melody.length,
    lines: fitted,
    ...(unsung.length ? { phrasesWithoutLyrics: unsung } : {}),
  };
}
