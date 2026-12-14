import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import { type ModelLimits, SUNO_MODELS, type SunoModel } from '../data/models.data.ts';
import { SECTION_TAGS, TAG_ALIASES } from '../data/tags.data.ts';

export interface Block {
  label: string;
  lines: string[];
}
export interface StructurePart {
  name: string;
  cue?: string | undefined;
}

const ROMAN: Readonly<Record<string, string>> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5' };

/** A section name as Suno's tag: Verse I → Verse 1, coro → Chorus. */
export function sunoTag(label: string): string {
  const clean = label.trim().replace(/\s+/g, ' ');
  const m = clean.match(/^(.*?)(?:\s+(\d+|[ivx]+))?$/i);
  const base = (m?.[1] ?? clean).toLowerCase();
  const num = m?.[2] ? (ROMAN[m[2].toLowerCase()] ?? m[2]) : '';
  const known = TAG_ALIASES[base] ?? SECTION_TAGS.find((t) => t.toLowerCase() === base);
  if (!known) return clean.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  return num ? `${known} ${num}` : known;
}
const kind = (tag: string) => tag.replace(/\s+\d+$/, '');

/** A lyrics block of [Label] sections, as written. */
export function parseBlock(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const head = line.match(/^\[([^\]]+)\]$/);
    if (head?.[1]) blocks.push({ label: head[1], lines: [] });
    else if (line) {
      const last = blocks.at(-1);
      if (!last) throw new MpmError('INVALID_INPUT', 'The lyrics must start with a [Label] line (e.g. [Verse 1]).');
      last.lines.push(line);
    }
  }
  return blocks;
}

interface Part {
  tag: string;
  cue: string | undefined;
  lines: string[];
}

/** The lyrics field: the lyric sections in order, with the instrumental parts of the structure between them. */
export function sunoLyrics(blocks: readonly Block[], structure: readonly StructurePart[] | undefined) {
  const tagged: Part[] = blocks.map((b) => {
    const [name = b.label, cue] = b.label.split(':');
    return { tag: sunoTag(name), cue: cue?.trim() || undefined, lines: b.lines };
  });
  const out: Part[] = [];
  if (!structure?.length) out.push(...tagged);
  else {
    let i = 0;
    for (const part of structure) {
      const tag = sunoTag(part.name);
      const next = tagged[i];
      if (next && kind(next.tag) === kind(tag)) {
        out.push({ ...next, cue: part.cue ?? next.cue });
        i++;
      } else out.push({ tag, cue: part.cue, lines: [] });
    }
    out.push(...tagged.slice(i));
  }
  const unknown = [...new Set(out.map((p) => kind(p.tag)).filter((k) => !SECTION_TAGS.includes(k)))];
  const text = out.map((p) => [`[${p.tag}${p.cue ? `: ${p.cue}` : ''}]`, ...p.lines].join('\n')).join('\n\n');
  return { text, unknown };
}

export interface PromptInput {
  model: SunoModel;
  title: string;
  style: string;
  exclude?: string | undefined;
  lyrics?: string | undefined;
  structure?: StructurePart[] | undefined;
  instrumental: boolean;
}

const tooLong = (field: string, text: string, max: number) => (text.length > max ? [`${field}: ${text.length}/${max} characters.`] : []);

export function sunoPrompt(input: PromptInput) {
  const limits: ModelLimits = SUNO_MODELS[input.model];
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!input.instrumental && !input.lyrics?.trim()) errors.push('No lyrics: pass them, or instrumental true.');
  if (/[^\x20-\x7E]/.test(input.style)) warnings.push('The style has non-English characters: write it in English.');
  if (input.exclude && limits.exclude === null) errors.push(`Suno ${input.model} has no field for styles to exclude.`);
  let lyrics = '';
  if (input.lyrics?.trim()) {
    const made = sunoLyrics(parseBlock(input.lyrics), input.structure);
    lyrics = made.text;
    if (made.unknown.length) warnings.push(`Tags Suno may not read: ${made.unknown.join(', ')}.`);
  } else if (input.structure?.length) lyrics = sunoLyrics([], input.structure).text;
  errors.push(
    ...tooLong('title', input.title, limits.title),
    ...tooLong('style', input.style, limits.style),
    ...tooLong('lyrics', lyrics, limits.lyrics),
    ...(input.exclude && limits.exclude !== null ? tooLong('exclude', input.exclude, limits.exclude) : []),
  );
  return {
    ok: errors.length === 0,
    model: input.model,
    fields: {
      title: input.title,
      style: input.style,
      ...(input.exclude ? { exclude: input.exclude } : {}),
      lyrics: input.instrumental && !lyrics ? '[Instrumental]' : lyrics,
      instrumental: input.instrumental,
    },
    characters: {
      title: `${input.title.length}/${limits.title}`,
      style: `${input.style.length}/${limits.style}`,
      lyrics: `${lyrics.length}/${limits.lyrics}`,
      ...(input.exclude && limits.exclude !== null ? { exclude: `${input.exclude.length}/${limits.exclude}` } : {}),
    },
    errors,
    warnings,
  };
}
