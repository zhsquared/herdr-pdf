# Using Herdr PDF

*Opening a PDF, reading it, and the keys. Back to [README](../README.md).*

## Open a PDF

From a terminal (the path must be absolute):

```bash
herdr-app do pane.split '{"direction":"right","mod":"pdf","props":{"file":"/full/path/to/file.pdf"}}'
```

It opens beside the focused pane; `"direction":"down"` opens it below.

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

- PDFs on this computer only.
- No text search or selection.
