import { AccountMode, AmberfireModelId } from './types';

export interface AmberfireModelMeta {
  id: AmberfireModelId;
  name: string;
  modes: AccountMode[];
  tier: 'core' | 'advanced' | 'work';
}

export const AMBERFIRE_MODELS: ReadonlyArray<AmberfireModelMeta> = [
  {
    id: 'amberx',
    name: 'AmberX',
    modes: ['child', 'adult', 'work'],
    tier: 'core',
  },
  {
    id: 'amberv',
    name: 'AmberV',
    modes: ['child', 'adult', 'work'],
    tier: 'core',
  },
  {
    id: 'firex',
    name: 'FireX',
    modes: ['adult', 'work'],
    tier: 'advanced',
  },
  {
    id: 'firev',
    name: 'FireV',
    modes: ['adult', 'work'],
    tier: 'advanced',
  },
  {
    id: 'workvx',
    name: 'WorkVX',
    modes: ['work'],
    tier: 'work',
  },
];

const MODELS_BY_MODE: Record<AccountMode, AmberfireModelMeta[]> = {
  child: AMBERFIRE_MODELS.filter((m) => m.modes.includes('child')),
  adult: AMBERFIRE_MODELS.filter((m) => m.modes.includes('adult')),
  work: AMBERFIRE_MODELS.filter((m) => m.modes.includes('work')),
};

export function getModelsForMode(mode: AccountMode): AmberfireModelMeta[] {
  return MODELS_BY_MODE[mode];
}

export function isModelAllowedForMode(
  modelId: AmberfireModelId,
  mode: AccountMode
): boolean {
  return AMBERFIRE_MODELS.some((m) => m.id === modelId && m.modes.includes(mode));
}

export function resolveModelForMode(
  requested: AmberfireModelId | string | undefined | null,
  mode: AccountMode
): AmberfireModelId {
  const candidate = requested as AmberfireModelId | undefined;
  if (candidate && isModelAllowedForMode(candidate, mode)) {
    return candidate;
  }
  if (mode === 'adult' && candidate === 'workvx') {
    return 'firev';
  }
  return 'amberx';
}

export function getModelMeta(modelId: AmberfireModelId): AmberfireModelMeta {
  return AMBERFIRE_MODELS.find((m) => m.id === modelId) || AMBERFIRE_MODELS[0];
}
