// The drum transcription models, pinned. Downloaded by install into
// .runtime/vendor/audio-analysis/ (never copied into this repository).

/** ADT_STR (Pierfrancesco Melucci et al.): transformer, trained on synthetic audio. License CC-BY-SA 4.0. */
export const ADT_STR = {
  repo: 'https://github.com/pier-maker92/ADT_STR.git',
  commit: 'ce00233422cae0155545d4c897d9a9d6194910e1',
  weights: 'Pierfrancesco/adt-str',
  variants: ['setting-tau-0.4', 'setting-tau-0.8'],
} as const;

/** ADTOF (Zehren et al.), PyTorch port by xavriley: frame RNN, trained on real recordings. */
export const ADTOF = {
  package: 'git+https://github.com/xavriley/ADTOF-pytorch@85c192e78f716ea0b111cc8a5ee4a8f6a3a4f8a9',
} as const;
