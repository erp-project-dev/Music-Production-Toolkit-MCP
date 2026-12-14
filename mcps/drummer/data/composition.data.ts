import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

/**
 * Concrete 4/4 starting patterns that keep each section's intention. Pieces are
 * named; the engine's map gives their pitches. Beats: 1 2 3 4, "&" = the eighth after.
 */
export const DRUMS_COMPOSITION: CompositionCriteria = {
  instrument: 'drums',
  role: 'Holds the time and the energy of each section; sets up every change.',
  meter: '4/4',
  principles: [
    'Snare on 2 and 4 in every section except where half-time is said (then snare on 3).',
    'One timekeeper per bar: closed hi-hat or ride, in eighths (1 & 2 & 3 & 4 &), never both.',
    'Repeat the section pattern every bar; vary only the last bar of each 4- or 8-bar phrase.',
    'Fill = last bar of the section before a new one: snare and toms in eighths or sixteenths on beats 3–4, ending before the next downbeat.',
    'Every new section starts with kick + crash on beat 1 of its first bar (verse may skip the crash).',
    'Velocities: snare and kick at the accent level the user wants; hi-hat/ride a little lower than the snare.',
  ],
  sections: {
    intro: 'Same pattern as the chorus or the verse, whichever the intro introduces; crash on beat 1; fill in its last bar.',
    verse: 'Closed hi-hat in eighths; kick on 1 and 3 (add 3& for drive); snare on 2 and 4. No crash after bar 1.',
    'pre-chorus':
      'Open hi-hat in eighths (or quarter notes on the floor tom); kick on 1, 2& and 3; snare on 2 and 4; last bar: a one-bar fill into the chorus.',
    chorus:
      'Ride (or open hi-hat) in eighths; kick on 1, 2&, 3 and 4& following the bass; snare on 2 and 4; crash on beat 1 of the first bar and of bar 5.',
    bridge: 'Half-time: hi-hat or ride in eighths, kick on 1, snare on 3 only; fill in its last bar.',
    solo: 'The chorus pattern, with crashes only every 8 bars.',
    outro: 'The chorus pattern; the last bar ends with kick + crash on beat 1 and nothing after.',
  },
  avoid: [
    'Fills in any bar that is not the end of a phrase or section.',
    'Crashes anywhere other than the start of a section or a phrase.',
    'Hi-hat and ride together, or more pieces at once than two hands and two feet.',
    'Changing the pattern inside a section.',
  ],
};
