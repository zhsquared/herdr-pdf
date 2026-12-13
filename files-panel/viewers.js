// Clicks in the Files panel: a PDF opens in the PDF viewer, a notebook in euporie, a text file in the
// tab's NeoVim, and a right-click on Markdown offers Preview, its rendered view. The install copies
// this file into the Files panel's copy (my-files) and writes VIEWERS, NOTEBOOKS and PREVIEWS.
import { h_flex, v_flex, Popover } from "gpui-base";
import { exec, focused, panes, run } from "herdr";

const VIEWERS = { pdf: "pdf" };
const NOTEBOOKS = { ipynb: "euporie-notebook" };
const PREVIEWS = { md: "herdr-md", markdown: "herdr-md" };

// The viewer or notebook pane opened for each file, so a second click focuses it.
const opened = new Map();
// The file whose right-click menu is open.
let menu = null;
// $XDG_RUNTIME_DIR, read once: NeoVim's sockets go there, inside the 108-character limit on a socket's path.
let runtime = null;

const extension = file => file.slice(file.lastIndexOf(".") + 1).toLowerCase();

/** Opens the file in a viewer mod beside the focused pane, or focuses the one opened for it before. */
function openViewer(file, mod, cx) {
  const known = opened.get(file);
  if (known && panes().some(p => p.pane === known)) {
    run("pane.focus", { pane: known });
    return;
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
}

/** Splits the focused pane with a new terminal running `argv`, and returns the new pane, or null. */
async function splitWith(argv, cx) {
  const before = new Set(panes().map(p => p.pane));
  run("pane.split", { direction: "right", argv });
  // A split's terminal keeps the size it started with until the layout next changes, so a full-screen
  // program draws for the wrong size; moving the pane's border 1 px and back sends the pane's real size.
  for (let i = 0; i < 20; i++) {
    await cx.sleep(50);
    const added = panes().find(p => p.terminal && !before.has(p.pane));
    if (added) {
      run("pane.resize", { pane: added.pane, direction: "left", px: 1 });
      run("pane.resize", { pane: added.pane, direction: "right", px: 1 });
      return added.pane;
    }
  }
  return null;
}

/** Opens a notebook in a pane of its own beside the focused one, or focuses the one opened for it before. */
function openNotebook(file, program, cx) {
  const known = opened.get(file);
  if (known && panes().some(p => p.pane === known)) {
    run("pane.focus", { pane: known });
    return;
  }
  cx.spawn(async cx => {
    const pane = await splitWith([program, file], cx);
    if (pane) opened.set(file, pane);
  });
}

// `file` reads only the start of a file; an empty file counts as text.
async function isText(file) {
  const r = await exec("file", ["-b", "--mime", "--", file]).catch(() => null);
  if (!r || r.code !== 0) return true;
  return !r.stdout.includes("charset=binary") || r.stdout.startsWith("inode/x-empty");
}

/** Opens a text file in the tab's NeoVim, through its socket, or in a new NeoVim beside the focused pane. */
async function openInNvim(file, tab, cx) {
  runtime ??= (await exec("sh", ["-c", 'printf %s "${XDG_RUNTIME_DIR:-/tmp}"']).catch(() => null))?.stdout || "/tmp";
  const socket = `${runtime}/nvim-herdr-${tab}.sock`;
  // --remote starts a hidden NeoVim of its own when nothing listens; --remote-expr fails instead,
  // and its answer is the NeoVim's terminal, to focus.
  const expr = `execute('edit ' .. fnameescape('${file.replace(/'/g, "''")}')) .. $HC_TERMINAL_ID`;
  const r = await exec("nvim", ["--server", socket, "--remote-expr", expr], { timeout: 5000 }).catch(() => null);
  if (r?.code === 0) {
    const terminal = r.stdout.trim();
    if (terminal) run("pane.focus", { terminal });
    return;
  }
  // A socket left by a NeoVim that didn't exit cleanly would stop the new one from listening.
  await exec("rm", ["-f", socket]).catch(() => null);
  await splitWith(["nvim", "--listen", socket, file], cx);
}

/**
 * A click on a file: a viewer's file opens in its viewer, a notebook in euporie, a text file in the
 * tab's NeoVim, and a binary file in the panel's own preview, `preview(cx)`. Returns false to leave
 * the click to the panel.
 */
export function openFile(file, cx, preview) {
  const mod = VIEWERS[extension(file)];
  if (mod) {
    openViewer(file, mod, cx);
    return true;
  }
  const notebook = NOTEBOOKS[extension(file)];
  if (notebook) {
    openNotebook(file, notebook, cx);
    return true;
  }
  const tab = focused()?.tab;
  if (!tab) return false;
  cx.spawn(async cx => {
    if (await isText(file)) await openInNvim(file, tab, cx);
    else preview(cx);
  });
  return true;
}

/** A file's row; when the file has a rendered view, a right-click on it opens a menu with Preview. */
export function withMenu(file, t, row) {
  const mod = file && PREVIEWS[extension(file)];
  if (!mod) return row;
  return Popover.new(`menu-${file}`).mouse_button("right").anchor("top_left")
    .open(menu === file)
    .on_open_change((open, cx) => {
      menu = open ? file : null;
      cx.notify();
    })
    .trigger(row)
    .content(v_flex().min_w(140).p(4).rounded(8).bg(t.popover).border_1().border_color(t.border).text_color(t.foreground)
      .child(h_flex().id(`preview-${file}`).h(28).px(10).items_center().rounded(6).cursor_pointer().hover(s => s.bg(t.hover))
        .on_click((_e, cx) => {
          menu = null;
          openViewer(file, mod, cx);
          cx.notify();
        })
        .child("Preview")));
}
