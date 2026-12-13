# Line Break Leap benchmark

Run from the output directory.

```sh
cd files
node bench/run.mjs
```

| Level set | Unsolvable | Trivial (0 or 1 change) | Mean minimum changes |
| --- | ---: | ---: | ---: |
| v1 | 0 | 1 | 2 |
| v2 | 0 | 0 | 3 |

v1 default minimums in level order 3, 1, 2.

v2 default minimums in level order 2, 3, 4.

The table starts each level at its minimum allowed width. The mean uses solvable levels only.
[RESULTS_v1_v2.json](./RESULTS_v1_v2.json) includes every allowed starting width for both level sets and all random levels.
**Reachable from start** counts distinct grid cells reachable with movement at the listed width.
**Solvable** and **minimum changes** allow resizing from that starting width to any allowed width.
The JSON also includes summaries across all allowed starts for v1 and v2.

200 seeded random levels (seed 1296126535) on Node v22.22.3. Default-start solve times in ms were 16.768 total, 0.047 median, 0.278 p95, and 0.671 max.
Timing includes level preparation and varies by machine and run. The seed fixes the levels.
