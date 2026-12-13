# Herdr PDF

A PDF viewer pane for the [Herdr](https://herdr.dev) app. It shows every page fit to the pane's width, scrolls with the mouse wheel or touch, zooms, and redraws in place when the PDF is rebuilt, so a LaTeX document can sit beside its source.

`pdftoppm` (poppler) renders only the pages on screen and the next few, into the mod's own cache.

## Docs

| Doc | Read it to |
|---|---|
| [docs/usage.md](docs/usage.md) | open a PDF, read it, use the keys and commands |
| [docs/develop.md](docs/develop.md) | test and change the mod, and see how it works |

## Install

Needs the Herdr app, poppler (`pdfinfo` and `pdftoppm`: `sudo apt install poppler-utils` on Ubuntu), and Node for the install script.

```bash
git clone https://github.com/zhsquared/herdr-pdf.git
cd herdr-pdf
npm run install-herdr      # copies mods/pdf/ to ~/.config/herdr-app/mods/pdf/
```

## Status

- **0.1:** the pane: pages, page number, zoom, keys, and refresh on rebuild. Tested on Herdr 0.1.21 on Linux.
- **Next:** opening PDFs from the Files panel, from paths clicked in terminals, and from the command palette.

## License

MIT
