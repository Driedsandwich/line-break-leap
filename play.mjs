import {
  hasReachedGoal, isGoalCell, layoutAt, move, prepareLevel, solvePrepared, startState,
} from './core/line-break-leap.mjs';
import { levelsV2 } from './core/levels-v2.mjs';

const byId = (id) => document.getElementById(id);
const appName = byId('app-name');
if (appName) document.title = appName.textContent;

const game = byId('game');
const board = byId('board');
const grid = byId('grid');
const ruler = byId('ruler');
const handle = byId('margin-handle');
const slider = byId('width');
const widthValue = byId('width-value');
const platforms = byId('platforms');
const status = byId('status');
const demo = byId('rewrap');
const solution = byId('solution');
const restart = byId('restart');
const actions = ['left', 'right', 'jump'];
const arrowActions = new Map([['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'jump']]);
const movementCue = 'Use the arrow buttons to walk and jump.';

let levelIndex = 0;
let puzzle;
let state;
let changes;
let drag;
let replaying = false;
let completed = false;

function node(tag, className, label = '') {
  const element = document.createElement(tag);
  if (className) element.setAttribute('class', className);
  element.textContent = label;
  return element;
}

function setText(id, text) {
  const element = byId(id);
  const label = String(text);
  if (element && element.textContent !== label) element.textContent = label;
}

function glyph(index) {
  const character = puzzle.chars[index];
  return /\s/u.test(character) ? ' ' : character;
}

function draw(layout, player) {
  const rows = layout.rows.map((row, y) => {
    const platform = node('li', 'platform');
    const number = node('span', 'row-number', String(y + 1).padStart(2, '0'));
    const cells = row.map((index, x) => {
      const active = x === player.x && y === player.y;
      const classes = ['cell'];
      if (isGoalCell(puzzle, index)) classes.push('goal-cell');
      if (active) classes.push('player-cell');
      const cell = node('span', classes.join(' '), glyph(index));
      if (active) cell.replaceChildren(node('span', 'player-glyph', glyph(index)), node('span', 'walker'));
      return cell;
    });
    platform.replaceChildren(number, ...cells);
    return platform;
  });
  board.replaceChildren(...rows);
}

function drawRuler() {
  if (!ruler) return;
  const ticks = Array.from({ length: puzzle.maxWidth + 1 }, (_, column) => {
    const major = column % 2 === 0;
    const item = node('span', major ? 'tick major' : 'tick');
    item.style.setProperty('--column', column);
    if (major) item.append(node('span', '', String(column)));
    return item;
  });
  ruler.replaceChildren(...ticks);
}

function rewrapTarget() {
  return state.width < puzzle.maxWidth ? puzzle.maxWidth : puzzle.minWidth;
}

function render(message = '', refreshPlatforms = false) {
  const layout = layoutAt(puzzle, state.width);
  const player = layout.positions[state.index];
  slider.value = String(state.width);
  widthValue.value = String(state.width);
  slider.setAttribute('aria-valuetext', `${state.width} characters`);
  handle?.setAttribute('aria-valuenow', String(state.width));
  handle?.setAttribute('aria-valuetext', `${state.width} characters`);
  grid?.style.setProperty('--width', state.width);
  setText('change-count', String(changes));
  setText('rewrap-target', rewrapTarget());
  let cue = changes > 0 ? movementCue : 'Rewrap the text to change the path.';
  if (replaying) cue = 'Watch the solution replay.';
  if (completed) cue = 'All levels cleared.';
  setText('play-cue', cue);

  draw(layout, player);
  if (refreshPlatforms) {
    platforms.replaceChildren(...layout.rows.map((row) => node('li', '', row.map(glyph).join(''))));
  }
  // Keep the live region quiet as the replay moves across individual letters.
  if (!replaying || refreshPlatforms) {
    const position = `Row ${player.y + 1}, column ${player.x + 1}, width ${state.width}.`;
    const update = message ? `${message} ${position}` : position;
    if (status.textContent !== update) status.textContent = update;
    status.setAttribute('data-cleared', String(message.includes('cleared')));
  }
}

function updateControls() {
  const locked = replaying || completed;
  slider.disabled = locked;
  for (const id of [...actions, 'solution', 'rewrap', 'margin-handle']) {
    byId(id)?.setAttribute('aria-disabled', String(locked));
  }
  restart.setAttribute('aria-disabled', String(replaying));
  restart.textContent = completed ? 'Play again' : 'Restart level';
}

function loadLevel(index, message = '') {
  levelIndex = index;
  const level = levelsV2[levelIndex];
  puzzle = prepareLevel(level);
  state = startState(puzzle);
  changes = 0;
  drag = null;
  completed = false;
  setText('level', `Level ${levelIndex + 1} of ${levelsV2.length}`);
  setText('level-name', level.name);
  setText('goal', `Goal word ${level.goalWord}`);
  setText('goal-word', level.goalWord);
  setText('min-width', level.minWidth);
  setText('max-width', level.maxWidth);
  slider.min = String(level.minWidth);
  slider.max = String(level.maxWidth);
  handle?.setAttribute('aria-valuemin', slider.min);
  handle?.setAttribute('aria-valuemax', slider.max);
  grid?.style.setProperty('--columns', puzzle.maxWidth);
  grid?.style.setProperty('--rows', Math.max(...puzzle.layouts.map(({ rows }) => rows.length)));
  drawRuler();
  updateControls();
  render(message, true);
}

function advanceLevel() {
  const message = `Level ${levelIndex + 1} cleared.`;
  if (levelIndex + 1 < levelsV2.length) {
    loadLevel(levelIndex + 1, `${message} Next goal ${levelsV2[levelIndex + 1].goalWord}.`);
  } else {
    completed = true;
    drag = null;
    const sliderHadFocus = document.activeElement === slider;
    updateControls();
    render(`${message} All levels cleared.`);
    if (sliderHadFocus) restart.focus();
  }
}

function step(action, width, replayMessage = '') {
  if (completed || (replaying && !replayMessage)) return;
  const next = move(puzzle, state, action, width);
  if (!next) {
    if (action !== 'width' && !replaying) render(action === 'jump' ? 'No landing above.' : 'No footing that way.');
    return;
  }
  const previousWidth = state.width;
  state = next;
  if (action === 'width') changes++;
  if (!replaying && hasReachedGoal(puzzle, state)) {
    advanceLevel();
    return;
  }
  let message = replayMessage;
  if (!message && action === 'width') {
    message = `Rewrapped from ${previousWidth} to ${state.width} characters.`;
    if (changes === 1) message += ` ${movementCue}`;
  }
  render(message, action === 'width');
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function showSolution() {
  if (replaying || completed) return;
  const start = startState(puzzle);
  const result = solvePrepared(puzzle, start);
  if (!result.solvable) {
    render('No solution found from the level start.');
    return;
  }
  const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  replaying = true;
  drag = null;
  updateControls();
  state = start;
  changes = 0;
  const message = `Replaying from the start. Width changes needed: ${result.minWidthChanges}.`;
  render(message, true);
  for (const { action, width } of result.path.slice(1)) {
    if (!reduceMotion || action === 'width') await pause(reduceMotion ? 650 : 185);
    step(action, width, message);
  }
  await pause(480);
  replaying = false;
  advanceLevel();
}

for (const action of actions) byId(action).addEventListener('click', () => step(action));
slider.addEventListener('input', () => step('width', Number(slider.value)));
demo?.addEventListener('click', () => step('width', rewrapTarget()));
solution.addEventListener('click', showSolution);
restart.addEventListener('click', () => {
  if (!replaying) loadLevel(completed ? 0 : levelIndex, completed ? 'New game.' : 'Level restarted.');
});

handle?.addEventListener('pointerdown', (event) => {
  if (replaying || completed || drag || event.button !== 0) return;
  handle.focus({ preventScroll: true });
  handle.setPointerCapture(event.pointerId);
  drag = {
    id: event.pointerId,
    startX: event.clientX,
    width: state.width,
    cell: ruler.getBoundingClientRect().width / puzzle.maxWidth,
  };
});

handle?.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const width = drag.width + Math.round((event.clientX - drag.startX) / drag.cell);
  step('width', Math.max(puzzle.minWidth, Math.min(width, puzzle.maxWidth)));
});

handle?.addEventListener('lostpointercapture', (event) => {
  if (event.pointerId === drag?.id) drag = null;
});

handle?.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const widths = {
    ArrowLeft: state.width - 1,
    ArrowDown: state.width - 1,
    ArrowRight: state.width + 1,
    ArrowUp: state.width + 1,
    Home: puzzle.minWidth,
    End: puzzle.maxWidth,
  };
  if (!Object.hasOwn(widths, event.key)) return;
  event.preventDefault();
  step('width', widths[event.key]);
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (game && event.target !== document.body && !game.contains(event.target)) return;
  if (event.key === '[' || event.key === ']') {
    event.preventDefault();
    step('width', state.width + (event.key === '[' ? -1 : 1));
    return;
  }
  const action = arrowActions.get(event.key);
  if (action && event.target !== slider && event.target !== handle) {
    event.preventDefault();
    step(action);
  }
});

loadLevel(0);
