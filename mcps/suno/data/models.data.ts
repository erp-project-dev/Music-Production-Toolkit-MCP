/**
 * Field limits per Suno model, in characters. Suno publishes no table of its
 * own: these follow the API references of the services that wrap it
 * (docs.sunoapi.org, checked 2026-12). Update them here when they change.
 */
export interface ModelLimits {
  title: number;
  style: number;
  lyrics: number;
  /** null: the model has no field for styles to exclude. */
  exclude: number | null;
}

export const SUNO_MODELS = {
  v6: { title: 80, style: 1000, lyrics: 5000, exclude: 1000 },
  'v5.5': { title: 80, style: 1000, lyrics: 5000, exclude: 1000 },
  v5: { title: 80, style: 1000, lyrics: 5000, exclude: 1000 },
  'v4.5': { title: 80, style: 1000, lyrics: 5000, exclude: 1000 },
  v4: { title: 80, style: 200, lyrics: 3000, exclude: null },
} as const satisfies Record<string, ModelLimits>;

export type SunoModel = keyof typeof SUNO_MODELS;
export const MODEL_IDS = Object.keys(SUNO_MODELS) as [SunoModel, ...SunoModel[]];
