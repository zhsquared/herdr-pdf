# Developing Herdr PDF

*Tests, checks, and how the mod works. Back to [README](../README.md).*

## Files

| Path | What it is |
|---|---|
| `mods/pdf/main.js` | The pane |
| `mods/pdf/pages.js` | Pure helpers: reading `pdfinfo`, page sizes, render names, zoom steps |
| `mods/pdf/link.js` | Opens `.pdf` paths clicked in terminals |
| `mods/pdf/mod.json` | The mod's manifest: focusable, the link rule, the palette entry |
| `files-panel/viewers.js` | Copied into the Files panel's copy: a PDF click to this pane, a notebook's to euporie, a text file's to the tab's NeoVim, and Markdown's right-click menu |
| `test/pages.test.js` | Tests for `pages.js` |
| `scripts/install.mjs` | Copies `mods/pdf/` into Herdr, makes the Files panel's copy, and points the layout at it |

## Commands

| Task | Terminal |
|---|---|
| Run the tests | `npm test` |
| Install, which also reloads open panes | `npm run install-herdr` |
| Check that the installed mod loads and renders | `herdr-app check ~/.config/herdr-app/mods/pdf` |
| See load errors | `herdr-app status` |

Herdr's guide to mods is `~/.config/herdr-app/AGENTS.md`, with the API in `herdr.d.ts` and `gpui-kit.d.ts` beside it. A check renders the mod without a file, so code that only runs with pages loaded needs a live test.

## How it works

- **Pages as images:** `pdftoppm` renders a page to PNG in `mods/pdf/.cache/<hash of the path>/`, named by the PDF's change stamp (`stat -c %Y-%s`), the render width and the page. `image()` reads only from Herdr's folder, so the cache lives there.
- **Only what shows:** `pdfinfo` gives every page's size, so the virtual list knows every page's height at once. Its render callback reports the visible range; the visible pages, the next two and the one before are rendered, two `pdftoppm` at a time.
- **Two list items a page:** for an item taller than the screen, `scroll_to_item` lines up the item's bottom with the screen's bottom. So each page is two items, its first screenful and the rest, and scrolling to the first brings the page's top to the top.
- **During render:** the list's callback runs during render, where `cx.notify()` throws, so it hands the redraw to a task (`cx.spawn`). Scroll requests are made in `render`.
- **The Files panel's copy:** the install clones Herdr's `files` mod to `my-files`, adds an import of `viewers.js`, sends the click on a file to `openFile` first, and makes each row the trigger of `withMenu`'s `Popover`, opened by the right button. Clicks only: the panel also calls `show()` to restore its last preview, which must not open panes. Edits go into a fresh clone, so the install clones again when the copy has other edits. After a Herdr update, delete `~/.config/herdr-app/mods/my-files` and run the install again to start from the new Files panel; if the lines it edits changed, it stops and names the line.
- **A text file:** `file --mime` tells text from binary by the file's start (an empty file is text); binary goes to the panel's own preview. Each Herdr tab's NeoVim listens on `$XDG_RUNTIME_DIR/nvim-herdr-<tab>.sock`. A click sends `nvim --server <socket> --remote-expr`, which opens the file and answers with that NeoVim's terminal (`$HC_TERMINAL_ID`), to focus; `--remote` would start a hidden NeoVim when nothing listens. When none listens, a new pane runs `nvim --listen <socket> <file>`.
- **A notebook:** a click splits the focused pane with `euporie-notebook <file>`, and the pane is remembered, so a second click focuses it. The install routes `.ipynb` only when `euporie-notebook` is on the PATH.
- **A new pane's size:** in Herdr 0.1.21 a split's terminal keeps the size it started with until the layout next changes, so NeoVim or euporie would draw for the wrong size; `splitWith` moves the new pane's border 1 px and back, which sends its real size.
- **Refresh:** `watchFolder` on the PDF's folder, falling back to polling. After a change, the pane waits until `stat` holds still for half a second, then reloads.
