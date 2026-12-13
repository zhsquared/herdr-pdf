# Developing Herdr PDF

*Tests, checks, and how the mod works. Back to [README](../README.md).*

## Files

| Path | What it is |
|---|---|
| `mods/pdf/main.js` | The pane |
| `mods/pdf/pages.js` | Pure helpers: reading `pdfinfo`, page sizes, render names, zoom steps |
| `mods/pdf/mod.json` | The mod's manifest |
| `test/pages.test.js` | Tests for `pages.js` |
| `scripts/install.mjs` | Copies `mods/pdf/` into Herdr |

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
- **Refresh:** `watchFolder` on the PDF's folder, falling back to polling. After a change, the pane waits until `stat` holds still for half a second, then reloads.
