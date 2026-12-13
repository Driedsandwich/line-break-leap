# Testing and iteration

These were automated builder tests. No human playtests were run.

1. **v1.** Wrote “First light,” “The crossing,” and “The tower” before running the solver on them. Saved those paragraphs and width ranges in [levels-v1.mjs](./core/levels-v1.mjs).
2. **Test.** Started each level at the first character of its start word, tried every allowed starting width, and counted reachable cells with that width held fixed. Then used the solver to find the fewest resizes to the goal from each start.
3. **What the numbers showed.** From the default starts, v1 required `3, 1, 2` changes in level order. All levels were solvable, one was trivial, and the mean was `2`. “The crossing” needed no resize from widths `12`, `13`, and `14`. Across all allowed starts, v1 printed `"trivial":9`.
4. **v2.** Rewrote all three paragraphs and adjusted their width ranges. Used solver feedback to select drafts with increasing minimums from the default starts and at least two changes from every allowed start. The same mechanics and solver evaluated both sets.
5. **v2 numbers.** The default minimums were `2, 3, 4`. The run printed `0` unsolvable, `0` trivial, and a mean of `3`. Across all allowed starts, v2 printed `"trivial":0`. The automated tests also replayed the path from every allowed v2 starting width.

Difficulty here means the minimum number of width changes. The benchmark measures that property of the puzzles. How difficult players find them and whether they can finish the demo in two minutes are unknown.

See [benchmark results](./bench/RESULTS.md) for the reproduction command and [per-width results](./bench/RESULTS_v1_v2.json) for all starts.
