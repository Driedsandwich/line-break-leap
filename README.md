# Line Break Leap

## About

Line Break Leap is a three-level text platformer where a paragraph doubles as the playing field. Change its width, then walk and jump across the new lines to reach the goal word.

## Try it

[Play on GitHub Pages](https://driedsandwich.github.io/line-break-leap/). This is the deployment URL for the `line-break-leap` repo.

Open `index.html` directly to play offline, or publish the contents of this folder at the root of a GitHub Pages site. The site runs without installation or a build step.

Select **Rewrap text to 10 characters** to see the built-in sample change. The button shows the next width, and the draggable margin shows the current width. Use the on-screen arrow buttons to walk and jump. On a keyboard, use **←** and **→** to walk, **↑** to jump, and **[** and **]** to change the width. **Show a solution** replays a route with the fewest width changes from the level’s default start.

## How it works

The game wraps the paragraph into lines that become platforms. Walk off the right edge of a line to drop to a line below, or jump up one line. Changing the width moves the platforms and keeps the walker with the same character. Reach any letter in the highlighted goal word to clear the level.

## How testing shaped it

| Level set | Unsolvable | Trivial (0 or 1 change) | Mean minimum changes |
| --- | ---: | ---: | ---: |
| v1 | 0 | 1 | 2 |
| v2 | 0 | 0 | 3 |

- **v1.** The first set used three draft paragraphs, and the solver found that one needed only one width change from its default start.
- **v2.** Rewriting the paragraphs and adjusting their width ranges raised the default minimums to 2, 3, and 4 in level order.

These figures come from automated tests run by the builder. No user studies contributed to them. [Testing and iteration](./TESTING.md) · [Benchmark results](./bench/RESULTS.md)

Run the tests and benchmark with Node.js from this directory.

```sh
node --test
node bench/run.mjs
```

The benchmark command refreshes its Markdown and JSON results. The timing figures vary by run.

See [CHANGES_v2.md](./CHANGES_v2.md) for the interface changes and verification results.

## For AI agents

- Read the tool description, example input, and result format in [llms.txt](./llms.txt).
- Validate solve requests and results with the [API JSON Schema](./api/solve_line_break_leap.json).
- Find the local stdio server and launch command in the [MCP folder](./mcp/).

## Prior work

- The closest comparison for reflow is Overset, where text wraps around rocks and a sword, while Line Break Leap lets the player set the width and walk the resulting lines. [Overset](https://ar9av.in/builds/overset/)
- Lost Words lets players rearrange diary words into platforms, while Line Break Leap rearranges whole lines through a width change. [Lost Words: Beyond the Page](https://store.steampowered.com/app/599610/Lost_Words_Beyond_the_Page/)
- Tipografia lets players cut and paste individual letters as footholds, while Line Break Leap keeps the paragraph in order and changes where lines break. [Tipografia](https://aoeop.itch.io/tipografia)
- windowframe lets players pull the window edges to shape their route, while Line Break Leap’s edge controls the width of a paragraph. [windowframe](https://managore.itch.io/windowframe)
- Fugazi’s *Line Break Leap* EP shares the title with this text platformer. [Dischord Records](https://dischord.com/release/035/line-break-leap)

## Credits

Built by a solo student entrant. AI coding agents (OpenAI Codex) wrote the code and screen mock-ups under the entrant's direction. Claude Code (Anthropic) coordinated the agents, re-ran and reviewed the tests and screenshots, and recorded the demo video.

The browser game uses system fonts and bundles no third-party libraries or assets. The MCP server uses the Node.js standard library. Node.js core uses MIT, and its distribution includes additional notices. [Node.js licence](https://github.com/nodejs/node/blob/main/LICENSE)

## License

[MIT](./LICENSE) · Copyright (c) 2026 Driedsandwich
