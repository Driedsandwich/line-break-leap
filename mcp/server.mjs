import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { solve } from '../core/line-break-leap.mjs';

const tool = JSON.parse(readFileSync(new URL('../api/solve_line_break_leap.json', import.meta.url), 'utf8'));
const latestVersion = '2025-11-25';
const supportedVersions = new Set([latestVersion, '2025-06-18']);
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
let initialized = false;
let ready = false;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
const respond = (id, result) => send({ id, result });
const fail = (id, code, message) => send({ id, error: { code, message } });

function withinWidthBounds(value, { minimum, maximum }) {
  return Number.isInteger(value) && value >= minimum && value <= maximum;
}

function solveFromArguments(args) {
  const { properties } = tool.inputSchema;
  const levelRules = properties.level;
  if (!isObject(args) || Object.keys(args).some((key) => !Object.hasOwn(properties, key)) ||
      !isObject(args.level)) {
    throw new TypeError('Pass an object with level and optional initialWidth');
  }
  const { level, initialWidth } = args;
  if (levelRules.required.some((key) => !Object.hasOwn(level, key)) ||
      Object.keys(level).some((key) => !Object.hasOwn(levelRules.properties, key))) {
    throw new TypeError('Level fields are text, startWord, goalWord, minWidth and maxWidth');
  }
  const { text, startWord, goalWord, minWidth, maxWidth } = level;
  const textLimit = levelRules.properties.text.maxLength;
  if (typeof text !== 'string' || !text || text.length > 2 * textLimit ||
      Array.from(text).length > textLimit) {
    throw new RangeError(`Text must contain 1 to ${textLimit} code points`);
  }
  if (typeof startWord !== 'string' || !startWord || typeof goalWord !== 'string' || !goalWord) {
    throw new TypeError('Start and goal words must be nonempty strings');
  }
  if (!withinWidthBounds(minWidth, levelRules.properties.minWidth) ||
      !withinWidthBounds(maxWidth, levelRules.properties.maxWidth) ||
      (initialWidth !== undefined && !withinWidthBounds(initialWidth, properties.initialWidth))) {
    throw new RangeError('Widths must be integers from 1 through 120');
  }
  return solve(level, initialWidth);
}

function handle(message) {
  if (!isObject(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    fail(null, -32600, 'Invalid Request');
    return;
  }
  const { id, method, params } = message;
  if (id === undefined) {
    if (method === 'notifications/initialized' && initialized) ready = true;
    return;
  }
  if (!Number.isFinite(id) && typeof id !== 'string') {
    fail(null, -32600, 'Invalid request id');
    return;
  }
  if (method === 'ping') {
    respond(id, {});
    return;
  }
  if (method === 'initialize') {
    if (initialized || typeof params?.protocolVersion !== 'string') {
      fail(id, -32602, 'Invalid initialize request');
      return;
    }
    const requested = params.protocolVersion;
    initialized = true;
    respond(id, {
      protocolVersion: supportedVersions.has(requested) ? requested : latestVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'line-break-leap', version: '1.0.0' },
    });
    return;
  }
  if (!ready) {
    fail(id, -32000, 'Server requires initialization');
    return;
  }
  if (method === 'tools/list') {
    respond(id, { tools: [tool] });
  } else if (method === 'tools/call') {
    if (params?.name !== tool.name) {
      fail(id, -32602, 'Unknown tool');
      return;
    }
    try {
      const result = solveFromArguments(params.arguments);
      respond(id, {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      });
    } catch (error) {
      respond(id, { content: [{ type: 'text', text: error.message }], isError: true });
    }
  } else {
    fail(id, -32601, 'Method not found');
  }
}

lines.on('line', (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    fail(null, -32700, 'Parse error');
    return;
  }
  handle(message);
});
