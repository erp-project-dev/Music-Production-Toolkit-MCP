import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { fitLyrics } from '../utils/lyrics.util.ts';

import { fitSectionsField, melodyField } from './lyrics.schema.ts';

export const fitTool = () =>
  defineTool({
    name: 'lyrics_fit',
    title: 'Lyricist: fit the lyrics to a melody',
    description:
      'Only when the user names a melody: check each line against the next phrase of it (notes separated by silence), one syllable per note, in any language. Split the lines into the syllables as sung ("som-bras del a-yer"; "_" holds a syllable over one more note). Returns per line the syllables, the notes, what is missing or too many, and each syllable with its note. Writes nothing.',
    input: { sections: fitSectionsField, melody: melodyField },
    mutates: false,
    async run({ sections, melody }) {
      if ('notes' in melody) return fitLyrics(sections, melody.notes, null);
      const midi = readMidi(melody.path);
      const track = midi.tracks[melody.trackIndex];
      if (!track) throw new MpmError('INVALID_INPUT', `The file has no track ${melody.trackIndex} (it has ${midi.tracks.length}).`);
      if (!track.notes.length) throw new MpmError('INVALID_INPUT', `Track ${melody.trackIndex} has no notes.`);
      return fitLyrics(sections, track.notes, midi.timeline.meters);
    },
  });
