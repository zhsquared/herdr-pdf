// Clicks on PDFs and Markdown in the Files panel open their viewer mods beside the focused pane.
// The install copies this file into the Files panel's copy (my-files) and writes VIEWERS.
import { panes, run } from "herdr";

const VIEWERS = { pdf: "pdf", md: "herdr-md", markdown: "herdr-md" };

// The viewer pane opened for each file, so a second click focuses it.
const opened = new Map();

/** Opens a file in its viewer beside the focused pane and returns true; false leaves it to the preview. */
export function openViewer(file, cx) {
  const mod = VIEWERS[file.slice(file.lastIndexOf(".") + 1).toLowerCase()];
  if (!mod) return false;
  const known = opened.get(file);
  if (known && panes().some(p => p.pane === known)) {
    run("pane.focus", { pane: known });
    return true;
  }
  const before = new Set(panes().map(p => p.pane));
  run("pane.split", { direction: "right", mod, props: { file } });
  // run returns nothing, so the new pane is the viewer that wasn't there before.
  cx.spawn(async cx => {
    for (let i = 0; i < 20; i++) {
      await cx.sleep(50);
      const added = panes().find(p => p.mod === mod && !before.has(p.pane));
      if (added) return opened.set(file, added.pane);
    }
  });
  return true;
}
