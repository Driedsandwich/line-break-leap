const walkingActions = ['left', 'right', 'jump'];

function tokenize(chars) {
  const words = [];
  let index = 0;
  while (index < chars.length) {
    if (/\s/u.test(chars[index])) {
      index++;
      continue;
    }
    const start = index;
    while (index < chars.length && /\S/u.test(chars[index])) index++;
    words.push({ start, end: index, text: chars.slice(start, index).join('') });
  }
  return words;
}

function markedWord(words, label, field) {
  const matches = words.filter((word) => word.text === label);
  if (matches.length !== 1) {
    throw new RangeError(`${field} must match exactly one whitespace-delimited word`);
  }
  return matches[0];
}

function wrap(words, width) {
  const rows = [[]];
  const positions = [];
  let row = rows[0];

  function newRow() {
    row = [];
    rows.push(row);
  }

  function add(index) {
    positions[index] = { x: row.length, y: rows.length - 1 };
    row.push(index);
  }

  for (const [wordIndex, word] of words.entries()) {
    if (wordIndex > 0) {
      const separator = words[wordIndex - 1].end;
      if (row.length + 1 + word.end - word.start <= width) {
        add(separator);
      } else {
        newRow();
        // An invisible separator retains its index and shares the next glyph's cell.
        positions[separator] = { x: 0, y: rows.length - 1 };
      }
    }
    for (let index = word.start; index < word.end; index++) {
      if (row.length === width) newRow();
      add(index);
    }
  }
  return { rows, positions };
}

export function prepareLevel(level) {
  const { text, startWord, goalWord, minWidth, maxWidth } = level;
  if (typeof text !== 'string' || typeof startWord !== 'string' || typeof goalWord !== 'string') {
    throw new TypeError('text, startWord and goalWord must be strings');
  }
  if (!Number.isSafeInteger(minWidth) || !Number.isSafeInteger(maxWidth) ||
      minWidth < 1 || maxWidth < minWidth) {
    throw new RangeError('Widths must be positive safe integers in ascending order');
  }
  const chars = Array.from(text);
  const words = tokenize(chars);
  const start = markedWord(words, startWord, 'startWord');
  const goal = markedWord(words, goalWord, 'goalWord');
  const layouts = Array.from(
    { length: maxWidth - minWidth + 1 },
    (_, offset) => wrap(words, minWidth + offset),
  );
  return { chars, minWidth, maxWidth, layouts, startIndex: start.start, goal };
}

export function layoutAt(puzzle, width) {
  if (!Number.isSafeInteger(width) || width < puzzle.minWidth || width > puzzle.maxWidth) {
    throw new RangeError('Width must be an integer within the level range');
  }
  return puzzle.layouts[width - puzzle.minWidth];
}

export function startState(puzzle, width = puzzle.minWidth) {
  layoutAt(puzzle, width);
  return { width, index: puzzle.startIndex };
}

export function isGoalCell(puzzle, index) {
  return index >= puzzle.goal.start && index < puzzle.goal.end;
}

export function hasReachedGoal(puzzle, state) {
  const layout = layoutAt(puzzle, state.width);
  const { x, y } = layout.positions[state.index];
  return isGoalCell(puzzle, layout.rows[y][x]);
}

function landingIndex(layout, index, action) {
  const { rows, positions } = layout;
  const { x, y } = positions[index];
  if (action === 'jump') {
    const upper = rows[y - 1];
    if (!upper) return undefined;
    const landingX = Math.min(x, upper.length - 1);
    return x - landingX <= 3 ? upper[landingX] : undefined;
  }

  const nextX = x + (action === 'left' ? -1 : 1);
  if (nextX < 0) return undefined;
  for (let landingY = y; landingY < rows.length; landingY++) {
    if (nextX < rows[landingY].length) return rows[landingY][nextX];
  }
  return undefined;
}

// All actions resolve to a standing cell in one step. Null means the move is blocked.
export function move(puzzle, state, action, width = state.width) {
  if (action === 'width') {
    if (!Number.isSafeInteger(width) || width < puzzle.minWidth ||
        width > puzzle.maxWidth || width === state.width) return null;
    return { width, index: state.index };
  }
  if (!walkingActions.includes(action)) return null;
  const index = landingIndex(layoutAt(puzzle, state.width), state.index, action);
  return index === undefined ? null : { width: state.width, index };
}

export function reachableAtWidth(puzzle, width) {
  const start = startState(puzzle, width);
  const queue = [start];
  const indices = new Set([start.index]);
  let goalReachable = false;
  for (const state of queue) {
    if (hasReachedGoal(puzzle, state)) goalReachable = true;
    for (const action of walkingActions) {
      const next = move(puzzle, state, action);
      if (next && !indices.has(next.index)) {
        indices.add(next.index);
        queue.push(next);
      }
    }
  }
  return { indices: [...indices].sort((a, b) => a - b), goalReachable };
}

export function solvePrepared(puzzle, start = startState(puzzle)) {
  const { minWidth, maxWidth } = puzzle;
  const first = { width: start.width, index: start.index, action: 'start' };
  if (!layoutAt(puzzle, first.width).positions[first.index]) {
    throw new RangeError('The start index must have a cell at the starting width');
  }

  const key = ({ width, index }) => (width - minWidth) * puzzle.chars.length + index;
  const visited = new Set([key(first)]);
  const resizedIndices = new Set();
  let layer = [{ step: first, parent: null }];

  for (let changes = 0; layer.length > 0; changes++) {
    // Exhaust all zero-cost moves before taking any more width changes.
    for (const node of layer) {
      if (hasReachedGoal(puzzle, node.step)) {
        const path = [];
        for (let current = node; current; current = current.parent) path.push(current.step);
        return { solvable: true, minWidthChanges: changes, path: path.reverse() };
      }
      for (const action of walkingActions) {
        const next = move(puzzle, node.step, action);
        if (!next || visited.has(key(next))) continue;
        visited.add(key(next));
        layer.push({ step: { ...next, action }, parent: node });
      }
    }

    const nextLayer = [];
    for (const node of layer) {
      const { index } = node.step;
      if (resizedIndices.has(index)) continue;
      // One expansion reaches every width for this index at the lowest possible cost.
      resizedIndices.add(index);
      for (let width = minWidth; width <= maxWidth; width++) {
        const next = { width, index };
        if (visited.has(key(next))) continue;
        visited.add(key(next));
        nextLayer.push({ step: { ...next, action: 'width' }, parent: node });
      }
    }
    layer = nextLayer;
  }
  return { solvable: false, minWidthChanges: null, path: [] };
}

export function solve(level, initialWidth = level.minWidth) {
  const puzzle = prepareLevel(level);
  return solvePrepared(puzzle, startState(puzzle, initialWidth));
}
