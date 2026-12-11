import type { PhoneModel, StudioLayer } from '../types/domain';

export interface StudioHistoryState {
  past: StudioLayer[][];
  present: StudioLayer[];
  future: StudioLayer[][];
}

export function createHistoryState(initial: StudioLayer[]): StudioHistoryState {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushHistory(
  state: StudioHistoryState,
  nextLayers: StudioLayer[],
  maxSteps = 40,
): StudioHistoryState {
  const past = [...state.past, state.present].slice(-maxSteps);
  return {
    past,
    present: nextLayers,
    future: [],
  };
}

export function undoHistory(state: StudioHistoryState): StudioHistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory(state: StudioHistoryState): StudioHistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

export function reorderLayer(
  layers: StudioLayer[],
  id: string,
  direction: 'up' | 'down',
): StudioLayer[] {
  const index = layers.findIndex((l) => l.id === id);
  if (index === -1) return layers;
  const targetIndex = direction === 'up' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= layers.length) return layers;
  const copy = [...layers];
  const [moved] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, moved);
  return copy;
}

export function clampLayerTransform(layer: StudioLayer): StudioLayer {
  return {
    ...layer,
    x: Math.min(0.95, Math.max(0.05, layer.x)),
    y: Math.min(0.95, Math.max(0.05, layer.y)),
    width: Math.min(1.5, Math.max(0.08, layer.width)),
    height: Math.min(1.5, Math.max(0.05, layer.height)),
    rotation: ((layer.rotation + 180) % 360 + 360) % 360 - 180,
    opacity: Math.min(1, Math.max(0.05, layer.opacity)),
  };
}

export function getCaseCanvasDimensions(
  model: Pick<PhoneModel, 'widthMm' | 'heightMm'>,
  baseHeightPx = 760,
): { width: number; height: number; aspectRatio: number } {
  const aspectRatio = model.widthMm / model.heightMm;
  return {
    width: Math.round(baseHeightPx * aspectRatio),
    height: baseHeightPx,
    aspectRatio,
  };
}
