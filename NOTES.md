# Line Break Leap notes

## Grid and solver rules

- Levels start on the first character of the exact, case-sensitive start token at the smallest allowed width. Any cell of the goal token wins. Each marker must match exactly one whitespace-delimited token, including punctuation.
- The grid uses Unicode code points as cells and source indices. Greedy wrapping takes whole words when they fit, with one visual space between words. A word wider than the column starts on a fresh line and splits into width-sized chunks. Leading and trailing whitespace is skipped. Each line occupies integer columns from 0 through its length minus one.
- A left or right step moves one column. If the destination column has no support in the current row, the player drops to the first row below with support in that column. With no landing cell, the move is blocked.
- A jump targets only the row immediately above. It lands in the same column if supported or at that row's nearest supported column. It can cross up to two intervening columns, so the takeoff and landing columns can be at most three apart. A jump with no such landing cell is blocked.
- Moves resolve directly to a standing cell. Resizing selects any allowed width in one action and preserves the original source index. When a visible separator wraps out of the grid, its index follows the first cell of the next word until the player moves or the separator becomes visible again.
- The solver performs breadth-first search in layers of width changes, exhausting free walk and jump actions before each new layer. It returns one path with a minimum number of width changes. Path length in movement steps can vary. The demo's solution button restarts the active level at its default width before replaying the path.
- The MCP tool accepts at most 2,000 source code points and width bounds from 1 through 120. The core precomputes a layout for every allowed width, so reuse it with ranges suited to the size of the text.

## Verification and known limits

- Node tests cover grid rules, solver outcomes, v2 path replay from every allowed starting width, a real MCP subprocess, and page controls with a stubbed DOM. The site's inline ES module uses the same core and level sources as the Node tests. Local file loading and hosted loading use that same module without any module fetches.
- Real browser layout, keyboard and assistive technology behavior, GitHub Pages deployment, and third-party MCP clients have not been verified.
- A code point always counts as one physics cell. System fonts, combining characters, and wide glyphs can make custom text look different from its grid. The page uses the built-in ASCII levels.
- Random timings reflect this Node run. The seed reproduces the input levels and their solver results. The level sets measure resize difficulty. Human play time and perceived difficulty are unknown.

## Dependencies and assets

- No third-party packages or downloaded assets are included. The MCP server uses the Node.js standard library and needs no installation. Node.js core uses the MIT license, and its distribution includes additional notices. [Node.js license](https://github.com/nodejs/node/blob/main/LICENSE)
- The playfield uses the browser's system monospace font. The chosen font and its license depend on the device. No font files are bundled. The sample paragraphs were written for this build.
- The stdio server implements the MCP initialization and tool messages directly. [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
