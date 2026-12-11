import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampLayerTransform,
  createHistoryState,
  getCaseCanvasDimensions,
  pushHistory,
  redoHistory,
  reorderLayer,
  undoHistory,
} from './studioMath';
import type { StudioLayer } from '../types/domain';

const sampleLayer = (id: string): StudioLayer => ({
  id,
  type: 'text',
  name: id,
  x: 0.5,
  y: 0.5,
  width: 0.4,
  height: 0.1,
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  text: 'தமிழ்',
});

test('undo/redo history tracks edits cleanly', () => {
  const s0 = createHistoryState([sampleLayer('a')]);
  const s1 = pushHistory(s0, [sampleLayer('a'), sampleLayer('b')]);
  assert.equal(s1.present.length, 2);

  const undone = undoHistory(s1);
  assert.equal(undone.present.length, 1);
  assert.equal(undone.future.length, 1);

  const redone = redoHistory(undone);
  assert.equal(redone.present.length, 2);
});

test('reorderLayer shifts layer order up and down within bounds', () => {
  const list = [sampleLayer('1'), sampleLayer('2'), sampleLayer('3')];
  const movedUp = reorderLayer(list, '1', 'up');
  assert.deepEqual(
    movedUp.map((l) => l.id),
    ['2', '1', '3'],
  );

  const movedDown = reorderLayer(movedUp, '1', 'down');
  assert.deepEqual(
    movedDown.map((l) => l.id),
    ['1', '2', '3'],
  );
});

test('clampLayerTransform enforces bounds and getCaseCanvasDimensions preserves model aspect ratio', () => {
  const clamped = clampLayerTransform({ ...sampleLayer('x'), x: 2, y: -1, opacity: 4 });
  assert.equal(clamped.x, 0.95);
  assert.equal(clamped.y, 0.05);
  assert.equal(clamped.opacity, 1);

  const dims = getCaseCanvasDimensions({ widthMm: 77.6, heightMm: 163.0 }, 1000);
  assert.equal(dims.height, 1000);
  assert.equal(dims.width, 476);
});
