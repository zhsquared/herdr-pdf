// A PDF in a pane: props.file, or one chosen with the file picker. pdftoppm renders the pages near the screen into this mod's cache,
// because image() reads only from Herdr's own folder.
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, v_virtual_list, Scrollbar, VirtualListScrollHandle } from "gpui-base";
import { exec, theme, props, settings, appHome, checking, nextCommand, watchFolder, window, panes, focused, pickFiles } from "herdr";
import { GAP, MARGIN, hash, pageHeights, pageRange, pageWidth, parsePdfinfo, renderName, renderWidth, splitPages, stepZoom, wanted } from "./pages.js";

const CACHE = "mods/pdf/.cache";
const JOBS = 2;
const POLL_MS = 1500, SETTLE_MS = 500;

const KEYS = {
  down: "next", pagedown: "next", space: "next", j: "next",
  up: "prev", pageup: "prev", k: "prev",
  home: "first", end: "last",
  "+": "zoom-in", "=": "zoom-in", "-": "zoom-out", "0": "fit",
};

export default class Pdf extends View {
  init(_props, cx) {
    this.file = null;
    this.pages = [];
    this.renders = new Map();
    this.busy = new Set();
    this.failed = new Set();
    this.range = { start: 0, end: 1 };
    this.zoom = 1;
    this.width = 0;
    this.scroll = VirtualListScrollHandle.new();
    this.handle = cx.focus_handle();
    if (checking()) return;
    cx.spawn(async cx => {
      for (;;) {
        const c = await nextCommand();
        if (c === "focus") this.handle.focus();
        // Every shown copy hears a command; the one with the keyboard acts, or the only one in this tab.
        else if (this.handle.is_focused() || panes().filter(p => p.mod === "pdf" && p.tab === focused()?.tab).length === 1) this.act(c, cx);
      }
    });
    if (props()?.file) this.open(props().file, cx);
    else this.choose(cx);
  }

  // Shows a file in this pane, and watches it for rebuilds.
  open(file, cx) {
    this.file = file;
    this.dir = `${CACHE}/${hash(file)}`;
    cx.spawn(async cx => {
      // Renders of PDFs not opened for two weeks go.
      await exec("find", [`${appHome()}/${CACHE}`, "-mindepth", "1", "-maxdepth", "1", "-type", "d", "-mtime", "+14", "-exec", "rm", "-rf", "{}", "+"]).catch(() => {});
      await this.load();
      cx.notify();
      this.pump(cx);
    });
    cx.spawn(async cx => this.watch(cx));
  }

  // The system file picker, for a pane opened without a file (Open PDF… in the command palette).
  choose(cx) {
    cx.spawn(async cx => {
      try {
        const files = await pickFiles({ prompt: "Open" });
        if (files?.[0]) this.open(files[0], cx);
      } catch (e) {
        this.error = `The file picker failed: ${e?.message ?? e}`;
      }
      cx.notify();
    });
  }

  // Reads the page sizes and the file's change stamp, and drops renders older than the last stamp.
  // A PDF still being written fails here and keeps its old pages.
  async load() {
    try {
      const [info, stat] = await Promise.all([
        exec("pdfinfo", ["-f", "1", "-l", "1000000", this.file]),
        exec("stat", ["-c", "%Y-%s", this.file]),
      ]);
      const pages = info.code === 0 ? parsePdfinfo(info.stdout) : [];
      if (!pages.length) {
        if (!this.pages.length) this.error = info.stderr.trim() || "This isn't a PDF";
        return false;
      }
      const dir = `${appHome()}/${this.dir}`, previous = this.stamp;
      await exec("mkdir", ["-p", dir]);
      this.pages = pages;
      this.stamp = stat.stdout.trim();
      this.error = null;
      for (const i of this.renders.keys()) if (i >= pages.length) this.renders.delete(i);
      // The previous stamp's renders stay on screen until the new ones replace them.
      const keep = [this.stamp, previous].filter(Boolean).flatMap(s => ["!", "-name", `${s}-*`]);
      await exec("find", [dir, "-name", "*.png", ...keep, "-delete"]).catch(() => {});
      return true;
    } catch {
      this.error = "Needs pdfinfo and pdftoppm (poppler-utils)";
      return false;
    }
  }

  async stat() {
    const r = await exec("stat", ["-c", "%Y-%s", this.file]).catch(() => null);
    return r?.code === 0 ? r.stdout.trim() : null;
  }

  // Waits for the folder to change (or polls, where Herdr can't watch it), then reloads once the
  // file holds still: LaTeX writes a PDF in pieces.
  async watch(cx) {
    const folder = this.file.slice(0, this.file.lastIndexOf("/")) || "/";
    const name = this.file.slice(folder.length + 1);
    let polling = false;
    for (;;) {
      if (polling) await cx.sleep(POLL_MS);
      else {
        try {
          const changed = await watchFolder(folder);
          if (!changed.some(path => path === this.file || path.endsWith(`/${name}`))) continue;
        } catch {
          polling = true;
          continue;
        }
      }
      // A rebuild while the window is hidden is checked once it shows again.
      while (window()?.visible === false) await cx.sleep(POLL_MS);
      let now = await this.stat();
      if (!now || now === this.stamp) continue;
      for (let tries = 0; tries < 40; tries++) {
        await cx.sleep(SETTLE_MS);
        const later = await this.stat();
        if (later === now) break;
        now = later;
      }
      if (await this.load()) {
        cx.notify();
        this.pump(cx);
      }
    }
  }

  // The render width for the current pane width and zoom, in window pixels.
  target() {
    return renderWidth(pageWidth(this.width, this.zoom), settings().zoom);
  }

  // Renders the wanted pages that lack a render at this stamp and width, at most JOBS at a time.
  pump(cx) {
    if (!this.width || !this.pages.length) return;
    const width = this.target(), stamp = this.stamp;
    for (const i of wanted(pageRange(this.range), this.pages.length)) {
      if (this.busy.size >= JOBS) return;
      const have = this.renders.get(i), key = `${stamp}:${width}:${i}`;
      if (this.busy.has(i) || this.failed.has(key) || (have?.stamp === stamp && have.width === width)) continue;
      this.busy.add(i);
      const name = renderName(stamp, width, i);
      cx.spawn(async cx => {
        try {
          const page = String(i + 1);
          const r = await exec("pdftoppm", ["-png", "-f", page, "-l", page, "-scale-to-x", String(width), "-scale-to-y", "-1",
            "-singlefile", this.file, `${appHome()}/${this.dir}/${name.slice(0, -".png".length)}`]);
          if (r.code !== 0) this.failed.add(key);
          else if (stamp === this.stamp) this.renders.set(i, { stamp, width, path: `${this.dir}/${name}` });
        } catch {
          this.failed.add(key);
        } finally {
          this.busy.delete(i);
          cx.notify();
          this.pump(cx);
        }
      });
    }
  }

  // Asks for a page's top at the top of the screen; render makes the list's scroll request.
  go(index) {
    if (this.pages.length) this.goTo = Math.max(0, Math.min(this.pages.length - 1, index));
  }

  // Zooming keeps the top page in place.
  setZoom(zoom, cx) {
    if (zoom === this.zoom) return;
    const top = pageRange(this.range).start;
    this.zoom = zoom;
    this.go(top);
    cx.notify();
    this.pump(cx);
  }

  act(command, cx) {
    // A held key repeats faster than the list redraws, so steps count from the page already asked for.
    const top = this.goTo ?? pageRange(this.range).start;
    cx.notify();
    if (command === "next") this.go(top + 1);
    else if (command === "prev") this.go(top - 1);
    else if (command === "first") this.go(0);
    else if (command === "last") this.go(this.pages.length - 1);
    else if (command === "zoom-in") this.setZoom(stepZoom(this.zoom, 1), cx);
    else if (command === "zoom-out") this.setZoom(stepZoom(this.zoom, -1), cx);
    else if (command === "fit") this.setZoom(1, cx);
  }

  button(id, label, onClick, t) {
    return div().id(id).h(22).px(6).flex().flex_none().items_center().rounded(6).text_size(12).cursor_pointer()
      .text_color(t.muted).hover(s => s.bg(t.hover)).on_click(onClick).child(label);
  }

  page(i, width, height, t) {
    const r = this.renders.get(i);
    return h_flex().w_full().h(height + GAP).pt(GAP).justify_center().items_start()
      .child(r
        ? image(r.path).w(width).h(height).flex_none()
        : div().w(width).h(height).flex_none().bg(t.surface).p(10).text_color(t.dim).child(`Page ${i + 1}`));
  }

  render(cx) {
    const t = theme(), count = this.pages.length;
    const width = pageWidth(this.width || 600, this.zoom), heights = pageHeights(this.pages, width);
    const parts = splitPages(heights, this.scroll.viewport_size().height);
    const top = Math.min(pageRange(this.range).start + 1, count);
    if (this.goTo !== undefined && count) {
      // A page that fits on the screen is one item, so it is centered instead.
      this.scroll.scroll_to_item(2 * this.goTo, parts[2 * this.goTo + 1] > 0 ? "top" : "center");
      this.goTo = undefined;
    }
    return v_flex().id("pdf").size_full().min_h(0).overflow_hidden().bg(t.background).text_color(t.foreground).text_size(13)
      .track_focus(this.handle)
      .on_key_down((e, cx) => {
        const command = KEYS[e.key === "g" && e.modifiers?.shift ? "end" : e.key];
        if (!command) return;
        this.act(command, cx);
        cx.stop_propagation();
      })
      .on_size_change((size, cx) => {
        this.width = size.width / settings().zoom;
        cx.notify();
        this.pump(cx);
      })
      .child(h_flex().h(32).flex_none().px(12).gap(6).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().min_w(0).truncate().font_medium().child(this.file?.split("/").pop() ?? "No file"))
        .when(count > 0, el => el
          .child(div().flex_none().pr(6).text_size(12).text_color(t.dim).child(`page ${top} of ${count}`))
          .child(this.button("pdf-out", "−", (_e, cx) => this.act("zoom-out", cx), t))
          .child(this.button("pdf-fit", `${Math.round(this.zoom * 100)}%`, (_e, cx) => this.act("fit", cx), t))
          .child(this.button("pdf-in", "+", (_e, cx) => this.act("zoom-in", cx), t))))
      .child(!this.file
        ? v_flex().p(14).gap(10).items_start().text_size(12).text_color(this.error ? t.ansi1 : t.dim)
          .child(this.error ?? "No PDF open")
          .child(div().id("pdf-choose").px(10).py(4).rounded(6).border_1().border_color(t.border).text_color(t.foreground).cursor_pointer()
            .hover(s => s.bg(t.hover)).on_click((_e, cx) => this.choose(cx)).child("Open a PDF…"))
        : this.error || !count
        ? div().p(14).text_size(12).text_color(this.error ? t.ansi1 : t.dim).child(this.error ?? "Loading…")
        // The list needs a definite size, and the min_w box scrolls sideways when a page is wider than the pane.
        : div().flex_1().min_h(0).relative()
          .child(div().id("pdf-x").size_full().overflow_x_scrollbar()
            .child(div().w_full().min_w(width + 2 * MARGIN).h_full()
              .child(v_virtual_list("pages", 2 * count, parts, i => String(i), (range, cx) => {
                // This runs during render, where notify throws, so a task redraws and renders.
                if (range.start !== this.range.start || range.end !== this.range.end) {
                  this.range = range;
                  cx.spawn(async cx => {
                    cx.notify();
                    this.pump(cx);
                  });
                }
                const out = [];
                // The second item shows the rest of the page by sliding it up by the first item's height.
                for (let i = range.start; i < range.end; i++) {
                  const n = i >> 1;
                  out.push(div().w_full().h(parts[i]).flex_none().overflow_hidden().relative()
                    .child(this.page(n, width, heights[n], t).absolute().left(0).top(i & 1 ? -parts[i - 1] : 0)));
                }
                return out;
              }).track_scroll(this.scroll).size_full())))
          .child(Scrollbar.vertical("pages").viewport_from_layout().absolute().inset_0()));
  }
}
