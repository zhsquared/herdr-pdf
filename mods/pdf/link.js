// Opens a .pdf path clicked in a terminal in the PDF pane, beside that terminal's pane.
import { run } from "herdr";

export async function handleLink({ link, source }) {
  // link.path is null for a file on another machine; Herdr's usual opener takes it.
  if (!link.path) return "pass";
  const props = { file: link.path };
  // A terminal shown as a layout block has no pane to split beside.
  if (source?.pane) run("pane.split", { direction: "right", pane: source.pane, mod: "pdf", props });
  else run("tab.new", { mod: "pdf", props });
  return "handled";
}
