import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { levelsV2 } from '../core/levels-v2.mjs';
import { solve } from '../core/line-break-leap.mjs';

test('stdio MCP lists one schema-backed tool and returns the shared solver result', { timeout: 5000 }, async (t) => {
  const executable = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
  // On Linux, real pipes also work when the sandbox restricts Unix socket operations.
  const child = process.platform === 'linux' && existsSync('/bin/bash')
    ? spawn('/bin/bash', ['-o', 'pipefail', '-c', 'cat | "$@" 2> >(cat >&2) | cat',
      'mcp-test', process.execPath, executable])
    : spawn(process.execPath, [executable]);
  const closed = once(child, 'close');
  t.after(() => {
    child.stdin.end();
    child.kill();
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  let id = 0;
  async function request(method, params) {
    send({ id: ++id, method, params });
    const line = await output.next();
    assert.equal(line.done, false, stderr || 'The server closed stdout before responding');
    const response = JSON.parse(line.value);
    assert.equal(response.jsonrpc, '2.0');
    assert.equal(response.id, id);
    return response.result;
  }

  const init = await request('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'line-break-leap-test', version: '1.0.0' },
  });
  assert.equal(init.protocolVersion, '2025-11-25');
  assert.deepEqual(init.capabilities, { tools: {} });
  send({ method: 'notifications/initialized' });

  const spec = JSON.parse(readFileSync(new URL('../api/solve_line_break_leap.json', import.meta.url), 'utf8'));
  assert.deepEqual(await request('tools/list'), { tools: [spec] });
  const { name } = spec;
  const { name: _title, ...level } = levelsV2[0];
  const initialWidth = level.minWidth + 1;
  const result = await request('tools/call', { name, arguments: { level, initialWidth } });
  assert.deepEqual(result.structuredContent, solve(level, initialWidth));
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);

  const unsolvable = await request('tools/call', {
    name,
    arguments: { level: { text: 'equal words', startWord: 'equal', goalWord: 'words', minWidth: 5, maxWidth: 5 } },
  });
  assert.deepEqual(unsolvable.structuredContent, { solvable: false, minWidthChanges: null, path: [] });

  const error = await request('tools/call', { name, arguments: { level, initialWidth: 0 } });
  assert.equal(error.isError, true);
  assert.match(error.content[0].text, /Widths/);
  child.stdin.end();
  assert.deepEqual(await closed, [0, null]);
  assert.equal(stderr, '');
});
