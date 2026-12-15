# Using Herdr PDF

*Opening a PDF, reading it, and the keys. Back to [README](../README.md).*

## Open a PDF

| From | Do | Terminal |
|---|---|---|
| The Files panel | Click the PDF | |
| A terminal | Click a `.pdf` path it printed | |
| Anywhere | Ctrl+Shift+P, then **Open PDF…**, then pick the file | |
| A script | | `herdr-app do pane.split '{"direction":"right","mod":"pdf","props":{"file":"/full/path/to/file.pdf"}}'` |

Each opens the PDF beside the pane you're in (from a terminal, beside that terminal). A second click on a PDF already opened from the Files panel goes to its pane. In a script, the path must be absolute, and `"direction":"down"` opens it below.

## Other files in the Files panel

| File | Click | Right-click | Terminal |
|---|---|---|---|
| Text: code, Markdown, notes | Opens in the tab's NeoVim, in a pane beside the focused one. The next file opens in the same NeoVim, as another tab along its top. | Markdown: **Preview**, rendered by [herdr-md](https://github.com/ryanthedev/herdr-md) if it's installed | `nvim <file>`; Preview: `herdr-app do pane.split '{"direction":"right","mod":"herdr-md","props":{"file":"/full/path/to/file.md"}}'` |
| Anything else, such as an image or an archive | The Files panel's own preview: "Binary file · no text preview" | | |

The panel shows the focused terminal's folder. Focusing a pane that isn't a terminal, such as a PDF, leaves it on the folder a terminal in that space last gave it, rather than the space's own folder; right after Herdr or the panel reloads, it uses the space's folder until a terminal there has the focus.

NeoVim must be on the PATH (`~/.local/bin/nvim`). Each Herdr tab has its own NeoVim; closing its pane or the tab ends it, so save first (Ctrl+S with [nvim-config](https://github.com/zhsquared/nvim-config)).

## Read

- The header shows the file name, the page at the top of the pane with the page count, and the zoom.
- Scroll with the mouse wheel or touch. A gray box with the page number shows until a page is rendered.
- Zoomed in past the pane's width, pages scroll sideways.

## Keys and commands

Click the pane first so it has the keyboard. Each key's command also works from a terminal or `keys.json`. A command reaches the PDF pane with the keyboard, or the only one in the tab.

| Key or button | What it does | Terminal |
|---|---|---|
| ↓, Page Down, Space, `j` | Next page | `herdr-app do pdf.next` |
| ↑, Page Up, `k` | Previous page | `herdr-app do pdf.prev` |
| Home | First page | `herdr-app do pdf.first` |
| End, `G` | Last page | `herdr-app do pdf.last` |
| `+` or `=`, or the header's **+** | Zoom in | `herdr-app do pdf.zoom-in` |
| `-`, or the header's **−** | Zoom out | `herdr-app do pdf.zoom-out` |
| `0`, or the header's percentage | Back to the pane's width | `herdr-app do pdf.fit` |

Zoom steps: 50, 75, 100 (the pane's width), 125, 150, 200 and 300 percent.

## Rebuilds

When the PDF changes (a LaTeX rebuild, say), the pane waits until the file stops changing, then redraws the pages in place, on the same page. It watches the PDF's folder; where Herdr can't watch it (more than 4,096 folders under it), it checks the file every 1.5 seconds.

## Cache

Renders go to `~/.config/herdr-app/mods/pdf/.cache/`, one folder per PDF. A rebuild deletes the renders from two versions back, and a PDF's folder goes after two weeks unopened. Deleting the folder any time is safe.

## Limits

- PDFs on this computer only. In a space on another machine, the Files panel keeps its own preview.
- No text search or selection.

## Undo the Files panel change

```bash
sed -i 's/"my-files"/"files"/' ~/.config/herdr-app/layouts/my-main.json
rm -r ~/.config/herdr-app/mods/my-files
```

Remove the pane too: `rm -r ~/.config/herdr-app/mods/pdf`.
