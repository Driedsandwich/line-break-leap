import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const page = read('../index.html');
const standalone = page.match(/<script type="module" id="site-runtime">\n([\s\S]+?)\n  <\/script>/)?.[1];

test('the file-compatible entry point uses the exact engine, levels, and UI sources', () => {
  const controller = read('../play.mjs');
  const ui = controller.slice(controller.indexOf('const byId'));
  const source = [read('../core/line-break-leap.mjs'), read('../core/levels-v2.mjs'), ui]
    .map((part) => part.trimEnd())
    .join('\n\n');
  assert.equal(standalone, source);
});

test('the shipped entry point rewraps on the first click and accepts margin dragging and keys', async (t) => {
  class Element {
    listeners = new Map();
    attributes = new Map();
    style = new Map();
    children = [];
    textContent = '';

    constructor() { this.style.setProperty = this.style.set.bind(this.style); }
    setAttribute(name, value) { this.attributes.set(name, value); }
    addEventListener(event, listener) { this.listeners.set(event, listener); }
    replaceChildren(...children) { this.children = children; }
    append(child) { this.children.push(child); }
    fire(event, payload) { return this.listeners.get(event)(payload); }
    focus() {}
    setPointerCapture(id) { this.captured = id; }
    getBoundingClientRect() { return { width: 320 }; }
  }

  const ids = Array.from(page.matchAll(/\bid="([^"]+)"/g), ([, id]) => id);
  const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
  elements['app-name'].textContent = 'Renamed game';
  const document = new Element();
  document.getElementById = (id) => elements[id] ?? null;
  document.createElement = () => new Element();
  const previousDocument = globalThis.document;
  globalThis.document = document;
  t.after(() => { globalThis.document = previousDocument; });

  const module = Buffer.from(standalone).toString('base64');
  await import(`data:text/javascript;base64,${module}`);
  const { width, board, rewrap, restart, platforms, status } = elements;
  const handle = elements['margin-handle'];
  const count = elements['change-count'];
  const nextWidth = elements['rewrap-target'];
  const liveWidth = elements['width-value'];
  const cue = elements['play-cue'];

  assert.equal(document.title, 'Renamed game');
  assert.equal(width.value, '6');
  assert.equal(liveWidth.value, '6');
  assert.equal(nextWidth.textContent, '10');
  assert.match(cue.textContent, /Rewrap the text/);
  assert.equal(platforms.children[0].textContent, 'Ink');
  assert.equal(board.children.length, 12);
  const initialCell = board.children[0].children[1];
  assert.equal(initialCell.children[0].textContent, 'I');
  assert.equal(initialCell.children[1].attributes.get('class'), 'walker');
  rewrap.fire('click');
  assert.equal(width.value, '10');
  assert.equal(liveWidth.value, '10');
  assert.equal(nextWidth.textContent, '6');
  assert.equal(cue.textContent, 'Use the arrow buttons to walk and jump.');
  assert.equal(platforms.children[0].textContent, 'Ink pools');
  assert.equal(board.children.length, 6);
  assert.equal(count.textContent, '1');
  assert.match(status.textContent, /Rewrapped from 6 to 10 characters\. Use the arrow buttons to walk and jump\. Row 1, column 1/);
  elements.right.fire('click');
  assert.match(status.textContent, /Row 1, column 2/);
  assert.equal(board.children[0].children[2].children[0].textContent, 'n');
  rewrap.fire('click');
  assert.equal(width.value, '6');
  assert.equal(nextWidth.textContent, '10');
  assert.equal(cue.textContent, 'Use the arrow buttons to walk and jump.');

  restart.fire('click');
  assert.match(cue.textContent, /Rewrap the text/);
  handle.fire('pointerdown', { button: 0, clientX: 200, pointerId: 1 });
  assert.equal(handle.captured, 1);
  handle.fire('pointermove', { clientX: 232, pointerId: 1 });
  assert.equal(width.value, '7');
  assert.equal(liveWidth.value, '7');
  assert.equal(handle.attributes.get('aria-valuenow'), '7');
  assert.equal(handle.attributes.get('aria-valuetext'), '7 characters');
  assert.equal(elements.grid.style.get('--width'), 7);
  assert.equal(cue.textContent, 'Use the arrow buttons to walk and jump.');
  assert.equal(count.textContent, '1');
  handle.fire('lostpointercapture', { pointerId: 1 });
  handle.fire('pointermove', { clientX: 264, pointerId: 1 });
  assert.equal(width.value, '7');

  let prevented = false;
  handle.fire('keydown', { key: 'End', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(width.value, '10');
  assert.equal(liveWidth.value, '10');
  assert.equal(nextWidth.textContent, '6');
  assert.equal(count.textContent, '2');
});

test('the displayed width belongs to the drag handle and movement precedes the keyboard tips', () => {
  const handle = page.match(/<div id="margin-handle"[\s\S]*?<\/div>/)?.[0];
  assert.match(handle, /<output id="width-value" for="width"/);
  assert.match(page, /<button[^>]*id="rewrap">Rewrap text to <span id="rewrap-target">10<\/span> characters<\/button>/);
  for (const action of ['left', 'jump', 'right']) {
    const button = page.indexOf(`id="${action}"`);
    assert.ok(button >= 0 && button < page.indexOf('class="field"'));
    assert.ok(button < page.indexOf('id="instructions"'));
  }
});

test('both HTML pages use inline favicons and relative local stylesheets', () => {
  for (const html of [page, read('../mcp/index.html')]) {
    assert.match(html, /<link rel="icon" href="data:,[^"]*">/);
    assert.match(html, /<link rel="stylesheet" href="\.\.?\/styles\.css">/);
  }
});

test('text, the walker, and control boundaries meet AA contrast against their surfaces', () => {
  const styles = read('../styles.css');
  const colors = Object.fromEntries(styles.matchAll(/--([\w-]+): #([\da-f]{6});/g)
    .map(([, name, value]) => [name, value]));
  function luminance(name) {
    const rgb = colors[name].match(/../g).map((hex) => parseInt(hex, 16) / 255);
    const [red, green, blue] = rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  function contrast(name, surface) {
    const [low, high] = [luminance(name), luminance(surface)].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  }
  for (const surface of ['white', 'page']) {
    for (const text of ['ink', 'muted', 'accent']) {
      assert.ok(contrast(text, surface) >= 4.5, `${text} on ${surface}`);
    }
    for (const control of ['rule', 'walker']) {
      assert.ok(contrast(control, surface) >= 3, `${control} on ${surface}`);
    }
  }
  assert.ok(contrast('white', 'accent') >= 4.5);
  assert.ok(contrast('white', 'accent-hover') >= 4.5);
  assert.ok(contrast('white', 'walker') >= 3);
});
