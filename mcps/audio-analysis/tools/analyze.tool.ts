import { existsSync } from 'node:fs';
import { extname, isAbsolute } from 'node:path';

import { z } from 'zod';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { DRUM_SCENARIOS, NOTICE, PITCH_RANGE } from '../data/notice.data.ts';
import { adtStrDir, modelsDir } from '../setup/setup.ts';
import type { DrumRole, RoleHit } from '../types/drum-roles.interface.ts';
import { type Alignment, snap, toBeat, velocityOf } from '../utils/beats.util.ts';
import { completeDrums } from '../utils/complete.util.ts';
import { runWorker } from '../utils/worker.util.ts';

export const INSTRUMENTS = ['drums', 'bass', 'synth'] as const;
const ROLES = ['kick', 'snare', 'hihat', 'ride', 'crash', 'tom'] as const satisfies readonly DrumRole[];
const AUDIO = ['.wav', '.aif', '.aiff', '.flac'];

const drumsOut = z.object({
  scenario: z.enum(['stems', 'single', 'impossible', 'silent']),
  hits: z.array(z.object({ role: z.string(), seconds: z.number(), strength: z.number(), velocity: z.number().optional() })),
  warnings: z.array(z.string()),
});
const pitchOut = z.object({
  notes: z.array(z.object({ pitch: z.number(), seconds: z.number(), length: z.number(), strength: z.number(), confidence: z.number() })),
  warnings: z.array(z.string()),
});

function audioFile(path: string): string {
  if (!isAbsolute(path)) throw new MpmError('INVALID_INPUT', `Give an absolute path: ${path}`);
  if (!AUDIO.includes(extname(path).toLowerCase()))
    throw new MpmError('NOT_SUPPORTED', `Only ${AUDIO.join(', ')} files are read: ${path}`, 'Export or convert the audio to WAV first.');
  if (!existsSync(path)) throw new MpmError('NOT_FOUND', `No such file: ${path}`);
  return path;
}

export const analyzeTool = () =>
  defineTool({
    name: 'audio_analyze',
    title: 'Audio analysis: audio to notes',
    description:
      'Analyze a recording of ONE instrument (drums, bass or synth) into a proposal of notes on the song grid: drum hits by role (kick, snare, hihat…), or pitched notes for bass and synth (one line at a time). It is an estimate, never exact: say so to the user. Give the audio as file (an absolute .wav/.aiff/.flac path), or for drums one file per piece as stems. No defaults for the timing: ask the user for the tempo (bpm), where the audio starts in the song (startBeat) and the grid; for drums also beatsPerBar and whether to complete what was not heard with the drum criteria. Reads only. Then a musician MCP validates the notes (a drum MCP maps the roles to the kit of the user) and writes a MIDI file, or a DAW MCP writes them if the user wants.',
    input: {
      instrument: z.enum(INSTRUMENTS).describe('What the audio is: drums, bass or synth. No default: ask the user.'),
      file: z.string().min(1).optional().describe('Absolute path of the audio (.wav, .aiff, .flac). Use it OR stems.'),
      stems: z
        .partialRecord(z.enum(ROLES), z.string().min(1))
        .optional()
        .describe('Drums only: one file per piece, e.g. {"kick": "/…/kick.wav", "snare": "/…/snare.wav"}. Use it OR file.'),
      bpm: z.number().positive().describe('Tempo of the song (constant over the audio). No default: ask.'),
      startBeat: z
        .number()
        .min(0)
        .describe('Song beat (quarter notes from beat 0) where the audio starts. Bar 2 in 4/4 = 4. No default: ask.'),
      offsetSeconds: z
        .number()
        .min(0)
        .optional()
        .describe('Seconds of silence or pre-roll in the file before startBeat. Omit when the file starts exactly there.'),
      grid: z
        .number()
        .positive()
        .max(1)
        .describe('Grid step in beats the notes snap to: 0.25 = sixteenths, 0.5 = eighths. No default: ask.'),
      beatsPerBar: z.number().int().min(1).max(16).optional().describe('Drums: quarter notes per bar (4 in 4/4). Required for drums.'),
      complete: z
        .boolean()
        .optional()
        .describe('Drums: complete what was not heard with the drum criteria (marked added). Required for drums: ask the user.'),
    },
    mutates: false,
    run: async (input) => {
      if (!!input.file === !!input.stems) throw new MpmError('NEEDS_INPUT', 'Give exactly one source: file or stems.');
      if (input.stems && input.instrument !== 'drums') throw new MpmError('INVALID_INPUT', 'stems is for drums only.');
      const align: Alignment = { startBeat: input.startBeat, offsetSeconds: input.offsetSeconds ?? 0, bpm: input.bpm };
      const beatOf = (seconds: number) => snap(toBeat(seconds, align), input.grid);

      if (input.instrument === 'drums') {
        if (input.beatsPerBar === undefined || input.complete === undefined)
          throw new MpmError('NEEDS_INPUT', 'Drums need beatsPerBar and complete (whether to fill in what was not heard). Ask the user.');
        const stems = input.stems ? Object.fromEntries(Object.entries(input.stems).map(([r, p]) => [r, audioFile(p)])) : undefined;
        const raw = drumsOut.parse(
          await runWorker('drums', {
            ...(stems ? { stems } : { file: audioFile(input.file ?? '') }),
            adtStr: adtStrDir,
            models: modelsDir,
          }),
        );
        const byKey = new Map<string, RoleHit>();
        let early = 0;
        for (const h of raw.hits) {
          const beat = beatOf(h.seconds);
          if (beat < input.startBeat) {
            early++;
            continue;
          }
          const role = ROLES.find((r) => r === h.role);
          if (!role) continue;
          const hit: RoleHit = {
            role,
            beat,
            velocity: h.velocity !== undefined ? Math.max(1, Math.min(127, Math.round(h.velocity))) : velocityOf(h.strength),
          };
          const key = `${role}@${beat}`;
          const prev = byKey.get(key);
          if (!prev || prev.velocity < hit.velocity) byKey.set(key, hit);
        }
        const heard = [...byKey.values()].sort((a, b) => a.beat - b.beat || a.role.localeCompare(b.role));
        const done =
          input.complete && heard.length ? completeDrums(heard, [{ beat: input.startBeat, numerator: input.beatsPerBar }]) : null;
        const warnings = [...raw.warnings];
        if (early) warnings.push(`${early} hits fell before startBeat (pre-roll?) and were left out: check offsetSeconds.`);
        return {
          instrument: 'drums',
          notice: input.complete ? NOTICE : 'This transcription is not 100% exact: it is an estimate of the recording. Review it by ear.',
          scenario: raw.scenario,
          scenarioInfo: DRUM_SCENARIOS[raw.scenario],
          hits: done?.hits ?? heard,
          heard: heard.length,
          added: done?.added ?? null,
          criteria: done?.criteria ?? [],
          warnings,
          timing: { ...align, grid: input.grid, beatsPerBar: input.beatsPerBar },
        };
      }

      const range = PITCH_RANGE[input.instrument];
      const raw = pitchOut.parse(await runWorker('pitch', { file: audioFile(input.file ?? ''), ...range }));
      const notes: { pitch: number; beat: number; length: number; velocity: number; confidence: number }[] = [];
      let early = 0;
      for (const n of raw.notes) {
        const beat = beatOf(n.seconds);
        if (beat < input.startBeat) {
          early++;
          continue;
        }
        const end = Math.max(beat + input.grid, beatOf(n.seconds + n.length));
        const note = {
          pitch: n.pitch,
          beat,
          length: snap(end - beat, input.grid),
          velocity: velocityOf(n.strength),
          confidence: Math.round(n.confidence * 100) / 100,
        };
        const last = notes.at(-1);
        if (last && last.beat === beat) {
          // Two notes on one grid step: one line keeps the surer one.
          if (note.confidence > last.confidence) notes[notes.length - 1] = note;
          continue;
        }
        if (last && last.beat + last.length > beat) last.length = snap(beat - last.beat, input.grid);
        notes.push(note);
      }
      const warnings = [...raw.warnings];
      if (input.instrument === 'synth')
        warnings.push('One line only: chords and pads are not transcribed (the strongest note of each moment comes out).');
      if (early) warnings.push(`${early} notes fell before startBeat (pre-roll?) and were left out: check offsetSeconds.`);
      return {
        instrument: input.instrument,
        notice: 'This transcription is not 100% exact: it is an estimate of the recording. Review it by ear.',
        notes,
        warnings,
        timing: { ...align, grid: input.grid },
      };
    },
  });
