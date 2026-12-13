import assert from 'node:assert/strict';
import test from 'node:test';

test('page controls move, resize, advance levels and replay with a stubbed DOM', async (t) => {
  const draw = { clearRect() {}, fillRect() {}, fillText() {}, strokeRect() {} };
  class Element {
    listeners = new Map();
    attributes = new Map();
    textContent = '';
    value = '';
    disabled = false;
    addEventListener(event, listener) { this.listeners.set(event, listener); }
    fire(event, payload) { return this.listeners.get(event)(payload); }
    getContext() { return draw; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    replaceChildren(...children) { this.children = children; }
  }
  const ids = [
    'board', 'width', 'width-value', 'platforms', 'status', 'solution',
    'restart', 'left', 'right', 'jump', 'level', 'goal',
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
  const document = new Element();
  document.getElementById = (id) => elements[id];
  document.createElement = () => new Element();
  const originalDocument = globalThis.document;
  const originalTimeout = globalThis.setTimeout;
  const originalMatchMedia = globalThis.matchMedia;
  const delays = [];
  globalThis.document = document;
  globalThis.setTimeout = (callback, delay) => {
    delays.push(delay);
    queueMicrotask(callback);
  };
  t.after(() => {
    globalThis.document = originalDocument;
    globalThis.setTimeout = originalTimeout;
    globalThis.matchMedia = originalMatchMedia;
  });

  await import('../play.mjs');
  const { goal, level, platforms, restart, solution, status, width } = elements;
  const click = (element) => element.fire('click');
  function key(key, target = elements.board) {
    let prevented = false;
    document.fire('keydown', { key, target, preventDefault() { prevented = true; } });
    return prevented;
  }

  assert.match(level.textContent, /Level 1/);
  assert.equal(goal.textContent, 'Goal word Seal');
  assert.equal(platforms.children[0].textContent, 'Ink');
  assert.equal(key('ArrowRight', width), false);
  for (let i = 0; i < 3; i++) assert.equal(key('ArrowRight'), true);
  assert.match(status.textContent, /Row 2, column 4/);
  key('ArrowUp');
  assert.match(status.textContent, /Row 1, column 3/);

  click(restart);
  for (let i = 0; i < 5; i++) key('ArrowRight');
  width.value = '7';
  width.fire('input');
  assert.match(status.textContent, /width 7/);
  key('ArrowRight');
  key('[');
  assert.match(status.textContent, /width 6/);
  key('ArrowRight');
  assert.match(level.textContent, /Level 2/);
  assert.match(status.textContent, /Level 1 cleared/);

  const playback = click(solution);
  assert.equal(width.disabled, true);
  assert.match(status.textContent, /Replaying/);
  key(']');
  click(restart);
  assert.match(level.textContent, /Level 2/);
  await playback;
  assert.match(level.textContent, /Level 3/);
  assert.equal(width.disabled, false);
  assert.ok(delays.includes(185));
  delays.length = 0;
  globalThis.matchMedia = (query) => ({ matches: query === '(prefers-reduced-motion: reduce)' });
  await click(solution);
  assert.match(status.textContent, /All levels cleared/);
  assert.deepEqual(delays, [650, 650, 650, 650, 480]);
  assert.equal(width.disabled, true);
  click(restart);
  assert.match(level.textContent, /Level 1/);
});
