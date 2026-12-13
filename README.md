# Herdr PDF

A PDF viewer pane for the [Herdr](https://herdr.dev) app. It shows every page fit to the pane's width, scrolls with the mouse wheel or touch, zooms, and redraws in place when the PDF is rebuilt, so a LaTeX document can sit beside its source.

`pdftoppm` (poppler) renders only the pages on screen and the next few, into the mod's own cache.

## Docs

| Doc | Read it to |
|---|---|
| [docs/usage.md](docs/usage.md) | open a PDF, read it, use the keys and commands |
| [docs/develop.md](docs/develop.md) | test and change the mod, and see how it works |

## Install

Needs the Herdr app, poppler (`pdfinfo` and `pdftoppm`: `sudo apt install poppler-utils` on Ubuntu), Node for the install script, NeoVim (`nvim` on the PATH) for the Files panel's text files, and [euporie](https://github.com/joouha/euporie) (`euporie-notebook` on the PATH) for its notebooks.

```bash
git clone https://github.com/zhsquared/herdr-pdf.git
cd herdr-pdf
npm run install-herdr
```

The install, with Herdr running:

1. Copies `mods/pdf/` to `~/.config/herdr-app/mods/pdf/`.
2. Clones Herdr's Files panel to `my-files` (Herdr's `mod.clone`) and edits it: a click on a PDF opens this pane, a click on a notebook opens it in euporie, a click on any other text file opens it in the tab's NeoVim, and a right-click on Markdown offers **Preview**, rendered by [herdr-md](https://github.com/ryanthedev/herdr-md) if it's installed.
3. Points the layout on screen at `my-files`. A layout of Herdr's own (`main`) is first cloned to `my-main`, which Herdr switches to, because Herdr replaces its own layouts and mods on every start.

Running it again updates the mod and keeps the copies, cloning the Files panel again when its edits have changed.

## Status

- **0.1:** the pane: pages, page number, zoom, keys, and refresh on rebuild. Tested on Herdr 0.1.21 on Linux.
- **0.2:** opening PDFs from the Files panel, from paths clicked in terminals, and from the command palette; Markdown from the Files panel opens in herdr-md.
- **0.3:** a text file from the Files panel opens in the tab's NeoVim (with [nvim-config](https://github.com/zhsquared/nvim-config), LazyVim's code features); Markdown's rendered view moves to **Preview** on a right-click.
- **0.4:** a notebook (`.ipynb`) from the Files panel opens in euporie.

## License

MIT
