import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import {
  prepareLevel, reachableAtWidth, solve, solvePrepared, startState,
} from '../core/line-break-leap.mjs';
import { levelsV1 } from '../core/levels-v1.mjs';
import { levelsV2 } from '../core/levels-v2.mjs';

const seed = 0x4d415247;
const randomCount = 200;

function generator(seed) {
  let state = seed;
  return (min, max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor(state / 2 ** 32 * (max - min + 1));
  };
}

function randomLevel(number, integer) {
  const words = Array.from({ length: integer(5, 24) }, () => {
    const length = integer(1, 12);
    return Array.from({ length }, () => String.fromCharCode(integer(97, 122))).join('');
  });
  const start = integer(0, words.length - 2);
  const goal = integer(start + 1, words.length - 1);
  words[start] = 'Start';
  words[goal] = 'Goal';
  const minWidth = integer(5, 24);
  return {
    name: `Random ${number}`,
    text: words.join(' '),
    startWord: 'Start',
    goalWord: 'Goal',
    minWidth,
    maxWidth: minWidth + integer(2, 9),
  };
}

function measureLevel(level) {
  const puzzle = prepareLevel(level);
  const widths = puzzle.layouts.map((_, offset) => {
    const width = level.minWidth + offset;
    const { indices, goalReachable } = reachableAtWidth(puzzle, width);
    const { solvable, minWidthChanges } = solvePrepared(puzzle, startState(puzzle, width));
    return {
      width,
      reachableFromStart: indices.length,
      goalReachableWithoutChanges: goalReachable,
      solvable,
      minWidthChanges,
    };
  });
  return { level, initialWidth: level.minWidth, widths };
}

function summarize(starts) {
  const solved = starts.filter(({ solvable }) => solvable);
  return {
    unsolvable: starts.length - solved.length,
    trivial: solved.filter(({ minWidthChanges }) => minWidthChanges <= 1).length,
    meanMinWidthChanges: solved.length === 0 ? null :
      solved.reduce((sum, { minWidthChanges }) => sum + minWidthChanges, 0) / solved.length,
  };
}

function measureSet(levels) {
  const measured = levels.map(measureLevel);
  return {
    defaultStarts: summarize(measured.map(({ widths }) => widths[0])),
    allStarts: summarize(measured.flatMap(({ widths }) => widths)),
    levels: measured,
  };
}

const integer = generator(seed);
const random = Array.from({ length: randomCount }, (_, i) => randomLevel(i + 1, integer));
const versions = { v1: measureSet(levelsV1), v2: measureSet(levelsV2) };

const times = [];
const randomStarts = [];
for (const level of random) {
  const start = performance.now();
  const result = solve(level);
  times.push(performance.now() - start);
  randomStarts.push(result);
}
const sorted = times.slice().sort((a, b) => a - b);
const middle = sorted.length / 2;
const timingMs = {
  total: times.reduce((sum, time) => sum + time, 0).toFixed(3),
  median: ((sorted[middle - 1] + sorted[middle]) / 2).toFixed(3),
  p95: sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(3),
  max: sorted.at(-1).toFixed(3),
};
const results = {
  node: process.version,
  seed,
  versions,
  random: {
    count: randomCount,
    defaultStarts: summarize(randomStarts),
    timingMs,
    levels: random.map(measureLevel),
  },
};

const table = [
  '| Level set | Unsolvable | Trivial (0 or 1 change) | Mean minimum changes |',
  '| --- | ---: | ---: | ---: |',
  ...Object.entries(versions).map(([name, { defaultStarts: s }]) =>
    `| ${name} | ${s.unsolvable} | ${s.trivial} | ${s.meanMinWidthChanges ?? 'n/a'} |`),
].join('\n');
const defaultMinimums = Object.entries(versions).map(([name, { levels }]) =>
  `${name} default minimums in level order ${levels.map(({ widths }) =>
    widths[0].minWidthChanges ?? 'unsolvable').join(', ')}.`);
const randomTiming = `${randomCount} seeded random levels (seed ${seed}) on Node ${process.version}. ` +
  `Default-start solve times in ms were ${timingMs.total} total, ${timingMs.median} median, ` +
  `${timingMs.p95} p95, and ${timingMs.max} max.`;

console.log(table);
for (const line of defaultMinimums) console.log(line);
for (const [name, { allStarts, levels }] of Object.entries(versions)) {
  console.log(`${name} all-start summary ${JSON.stringify(allStarts)}`);
  for (const { level, widths } of levels) {
    console.log(`${name} ${level.name} ${JSON.stringify(widths)}`);
  }
}
console.log(randomTiming);
console.log(`Random default-start summary ${JSON.stringify(results.random.defaultStarts)}`);

const markdown = `# Line Break Leap benchmark

Run from the output directory.

\`\`\`sh
cd files
node bench/run.mjs
\`\`\`

${table}

${defaultMinimums.join('\n\n')}

The table starts each level at its minimum allowed width. The mean uses solvable levels only.
[RESULTS_v1_v2.json](./RESULTS_v1_v2.json) includes every allowed starting width for both level sets and all random levels.
**Reachable from start** counts distinct grid cells reachable with movement at the listed width.
**Solvable** and **minimum changes** allow resizing from that starting width to any allowed width.
The JSON also includes summaries across all allowed starts for v1 and v2.

${randomTiming}
Timing includes level preparation and varies by machine and run. The seed fixes the levels.
`;
writeFileSync(new URL('./RESULTS_v1_v2.json', import.meta.url), JSON.stringify(results, null, 2) + '\n');
writeFileSync(new URL('./RESULTS.md', import.meta.url), markdown);
