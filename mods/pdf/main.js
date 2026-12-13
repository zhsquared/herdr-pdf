// A PDF in a pane (props.file). pdftoppm renders the pages near the screen into this mod's cache,
// because image() reads only from Herdr's own folder.
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, v_virtual_list, Scrollbar, VirtualListScrollHandle } from "gpui-base";
import { exec, theme, props, settings, appHome, checking } from "herdr";
import { GAP, MARGIN, hash, pageHeights, pageWidth, parsePdfinfo, renderName, renderWidth, wanted } from "./pages.js";

const CACHE = "mods/pdf/.cache";
const JOBS = 2;

export default class Pdf extends View {
  init(_props, cx) {
    this.file = props()?.file ?? null;
    this.dir = this.file ? `${CACHE}/${hash(this.file)}` : null;
    this.pages = [];
    this.renders = new Map();
    this.busy = new Set();
    this.failed = new Set();
    this.range = { start: 0, end: 1 };
    this.zoom = 1;
    this.width = 0;
    this.scroll = VirtualListScrollHandle.new();
    if (checking() || !this.file) return;
    cx.spawn(async cx => {
      await this.load();
      cx.notify();
      this.pump(cx);
    });
  }

  // Reads the page sizes and the file's change stamp. A PDF still being written fails here.
  async load() {
    try {
      const [info, stat] = await Promise.all([
        exec("pdfinfo", ["-f", "1", "-l", "1000000", this.file]),
        exec("stat", ["-c", "%Y-%s", this.file]),
      ]);
      const pages = info.code === 0 ? parsePdfinfo(info.stdout) : [];
      if (!pages.length) {
        this.error = info.stderr.trim() || "This isn't a PDF";
        return false;
      }
      await exec("mkdir", ["-p", `${appHome()}/${this.dir}`]);
      this.pages = pages;
      this.stamp = stat.stdout.trim();
      this.error = null;
      return true;
    } catch {
      this.error = "Needs pdfinfo and pdftoppm (poppler-utils)";
      return false;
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
    for (const i of wanted(this.range, this.pages.length)) {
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

  page(i, width, height, t) {
    const r = this.renders.get(i);
    return h_flex().w_full().h(height + GAP).flex_none().pt(GAP).justify_center().items_start()
      .child(r
        ? image(r.path).w(width).h(height).flex_none()
        : div().w(width).h(height).flex_none().bg(t.surface).p(10).text_color(t.dim).child(`Page ${i + 1}`));
  }

  render(cx) {
    const t = theme(), count = this.pages.length;
    const width = pageWidth(this.width || 600, this.zoom), heights = pageHeights(this.pages, width);
    const top = Math.min(this.range.start + 1, count);
    return v_flex().id("pdf").size_full().min_h(0).overflow_hidden().bg(t.background).text_color(t.foreground).text_size(13)
      .on_size_change((size, cx) => {
        this.width = size.width / settings().zoom;
        cx.notify();
        this.pump(cx);
      })
      .child(h_flex().h(32).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().min_w(0).truncate().font_medium().child(this.file?.split("/").pop() ?? "No file"))
        .when(count > 0, el => el.child(div().flex_none().text_size(12).text_color(t.dim).child(`page ${top} of ${count}`))))
      .child(this.error || !count
        ? div().p(14).text_size(12).text_color(this.error ? t.ansi1 : t.dim).child(this.error ?? (this.file ? "Loading…" : "No file: open one with props.file"))
        // The list needs a definite size, and the min_w box scrolls sideways when a page is wider than the pane.
        : div().flex_1().min_h(0).relative()
          .child(div().id("pdf-x").size_full().overflow_x_scrollbar()
            .child(div().w_full().min_w(width + 2 * MARGIN).h_full()
              .child(v_virtual_list("pages", count, heights.map(h => h + GAP), i => String(i), (range, cx) => {
                // This runs during render, where notify throws, so a task redraws and renders.
                if (range.start !== this.range.start || range.end !== this.range.end) {
                  this.range = range;
                  cx.spawn(async cx => {
                    cx.notify();
                    this.pump(cx);
                  });
                }
                const out = [];
                for (let i = range.start; i < range.end; i++) out.push(this.page(i, width, heights[i], t));
                return out;
              }).track_scroll(this.scroll).size_full())))
          .child(Scrollbar.vertical("pages").viewport_from_layout().absolute().inset_0()));
  }
}
