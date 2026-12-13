import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasReachedGoal, layoutAt, move, prepareLevel, reachableAtWidth, solve, startState,
} from '../core/line-break-leap.mjs';
import { levelsV1 } from '../core/levels-v1.mjs';
import { levelsV2 } from '../core/levels-v2.mjs';

function rowsAsText(puzzle, width) {
  return layoutAt(puzzle, width).rows.map((row) =>
    row.map((index) => puzzle.chars[index]).join('').replace(/\s/gu, ' '));
}

test('greedy wrap uses code points, folds whitespace and chunks oversized words', () => {
  const puzzle = prepareLevel({
    text: '  aa \t bbb cc 🐝🦋🦉oo  ',
    startWord: 'aa', goalWord: '🐝🦋🦉oo', minWidth: 4, maxWidth: 6,
  });
  assert.deepEqual(rowsAsText(puzzle, 6), ['aa bbb', 'cc', '🐝🦋🦉oo']);
  assert.deepEqual(rowsAsText(puzzle, 4), ['aa', 'bbb', 'cc', '🐝🦋🦉o', 'o']);
  assert.deepEqual(startState(puzzle), { width: 4, index: 2 });
  assert.equal(puzzle.chars[puzzle.goal.start], '🐝');
  assert.equal(puzzle.goal.end - puzzle.goal.start, 5);
  assert.equal(layoutAt(puzzle, 6).rows[0][2], 4);
});

test('changing width preserves the original index even for a wrapped separator', () => {
  const puzzle = prepareLevel({
    text: 'aa bb cccc', startWord: 'aa', goalWord: 'cccc', minWidth: 4, maxWidth: 5,
  });
  let state = startState(puzzle, 5);
  state = move(puzzle, move(puzzle, state, 'right'), 'right');
  assert.deepEqual(state, { width: 5, index: 2 });
  assert.deepEqual(layoutAt(puzzle, 5).positions[state.index], { x: 2, y: 0 });
  const narrower = move(puzzle, state, 'width', 4);
  assert.deepEqual(narrower, { width: 4, index: 2 });
  assert.deepEqual(layoutAt(puzzle, 4).positions[narrower.index], { x: 0, y: 1 });
  assert.deepEqual(move(puzzle, narrower, 'width', 5), state);
  assert.deepEqual(move(puzzle, narrower, 'right'), { width: 4, index: 4 });
  for (const width of [0, 3, 4, 4.1, 6]) {
    assert.equal(move(puzzle, narrower, 'width', width), null);
  }
});

test('walking moves one column and drops to the first lower row with support', () => {
  const puzzle = prepareLevel({
    text: 'aa bb ccccc dddddddd eeeeeeee',
    startWord: 'bb', goalWord: 'dddddddd', minWidth: 8, maxWidth: 8,
  });
  const start = startState(puzzle);
  assert.deepEqual(move(puzzle, start, 'left'), { width: 8, index: 2 });
  const edge = move(puzzle, start, 'right');
  assert.deepEqual(layoutAt(puzzle, 8).positions[edge.index], { x: 4, y: 0 });
  const fallen = move(puzzle, edge, 'right');
  assert.deepEqual(layoutAt(puzzle, 8).positions[fallen.index], { x: 5, y: 2 });
  assert.equal(hasReachedGoal(puzzle, fallen), true);
  assert.equal(move(puzzle, { width: 8, index: 0 }, 'left'), null);
  assert.equal(move(puzzle, { width: 8, index: puzzle.chars.length - 1 }, 'right'), null);
});

test('a jump goes up exactly one row and spans at most two intervening cells', () => {
  const puzzle = prepareLevel({
    text: 'aa bb abcdefghi', startWord: 'abcdefghi', goalWord: 'bb', minWidth: 9, maxWidth: 9,
  });
  const start = startState(puzzle);
  assert.deepEqual(move(puzzle, start, 'jump'), { width: 9, index: 0 });
  assert.equal(move(puzzle, { width: 9, index: 0 }, 'jump'), null);
  assert.deepEqual(move(puzzle, { width: 9, index: start.index + 7 }, 'jump'), { width: 9, index: 4 });
  assert.equal(move(puzzle, { width: 9, index: start.index + 8 }, 'jump'), null);
});

test('fixed-width reachability distinguishes a walk-only goal from a resize goal', () => {
  const level = {
    text: 'aa bb ccc', startWord: 'aa', goalWord: 'ccc', minWidth: 4, maxWidth: 5,
  };
  const puzzle = prepareLevel(level);
  assert.deepEqual(reachableAtWidth(puzzle, 5), { indices: [0, 1, 2, 3, 4], goalReachable: false });
  assert.equal(reachableAtWidth(puzzle, 4).goalReachable, true);
  assert.equal(solve(level).minWidthChanges, 0);
  assert.equal(solve(level, 5).minWidthChanges, 1);
});

test('an unreachable lower row yields an empty unsolvable result', () => {
  assert.deepEqual(solve({
    text: 'equal words', startWord: 'equal', goalWord: 'words', minWidth: 5, maxWidth: 5,
  }), { solvable: false, minWidthChanges: null, path: [] });
});

test('an already reached goal yields a zero-change path with the start state', () => {
  const result = solve({ text: 'here', startWord: 'here', goalWord: 'here', minWidth: 2, maxWidth: 2 });
  assert.deepEqual(result, {
    solvable: true, minWidthChanges: 0, path: [{ action: 'start', width: 2, index: 0 }],
  });
});

test('invalid bounds and missing or ambiguous markers fail clearly', () => {
  const level = { text: 'Start Goal', startWord: 'Start', goalWord: 'Goal', minWidth: 4, maxWidth: 6 };
  assert.throws(() => solve({ ...level, maxWidth: 3 }), /ascending order/);
  assert.throws(() => solve(level, 7), /within the level range/);
  assert.throws(() => solve({ ...level, startWord: 'start' }), /startWord/);
  assert.throws(() => solve({ ...level, text: 'Start Goal Goal' }), /goalWord/);
});

test('the two level sets retain their measured default-start minimums', () => {
  assert.deepEqual(levelsV1.map((level) => solve(level).minWidthChanges), [3, 1, 2]);
  assert.deepEqual(levelsV2.map((level) => solve(level).minWidthChanges), [2, 3, 4]);
});

test('every v2 starting width is nontrivial and its path replays through the movement core', () => {
  for (const level of levelsV2) {
    const puzzle = prepareLevel(level);
    for (let width = level.minWidth; width <= level.maxWidth; width++) {
      const { solvable, minWidthChanges, path } = solve(level, width);
      assert.equal(solvable, true, `${level.name} at width ${width}`);
      assert.ok(minWidthChanges >= 2);
      const [first, ...steps] = path;
      let state = startState(puzzle, width);
      assert.deepEqual(first, { ...state, action: 'start' });
      let changes = 0;
      for (const { action, index, width } of steps) {
        assert.equal(hasReachedGoal(puzzle, state), false);
        state = move(puzzle, state, action, width);
        assert.deepEqual(state, { index, width });
        if (action === 'width') changes++;
      }
      assert.equal(changes, minWidthChanges);
      assert.equal(hasReachedGoal(puzzle, state), true);
    }
  }
});
