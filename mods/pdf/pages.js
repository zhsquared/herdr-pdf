// Pure helpers for the PDF pane: pdfinfo's page sizes, page sizes on screen, and render names.

export const MARGIN = 12;
export const GAP = 12;
export const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** Each page's size in points, from `pdfinfo -f 1 -l <big>`; a page turned 90 or 270 degrees swaps its sides. */
export function parsePdfinfo(text) {
  const count = Number(/^Pages:\s+(\d+)/m.exec(text)?.[1] ?? 0);
  const sizes = new Map(), turned = new Set();
  for (const m of text.matchAll(/^Page\s+(\d+) size:\s+([\d.]+) x ([\d.]+) pts/gm)) sizes.set(Number(m[1]), [Number(m[2]), Number(m[3])]);
  for (const m of text.matchAll(/^Page\s+(\d+) rot:\s+(\d+)/gm)) if (Number(m[2]) % 180 !== 0) turned.add(Number(m[1]));
  const pages = [];
  let last = [612, 792];
  for (let n = 1; n <= count; n++) {
    const [w, h] = sizes.get(n) ?? last;
    last = [w, h];
    pages.push(turned.has(n) ? { w: h, h: w } : { w, h });
  }
  return pages;
}

/** A page's width on screen: the pane's width less the margins, times the zoom. */
export function pageWidth(paneWidth, zoom) {
  return Math.max(100, Math.round((paneWidth - 2 * MARGIN) * zoom));
}

/** Each page's height on screen at that width, keeping its shape. */
export function pageHeights(pages, width) {
  return pages.map(page => Math.round((width * page.h) / page.w));
}

/**
 * Each page as two list items: its first screenful and the rest. scroll_to_item lines an item's bottom
 * up with the screen's, so on the first item it brings the page's top to the top. A page no taller
 * than the screen stays one item, with an empty second.
 */
export function splitPages(heights, viewport) {
  return heights.flatMap(height => {
    const full = height + GAP, first = viewport > 0 && full > viewport ? viewport : full;
    return [first, full - first];
  });
}

/** The pages a range of list items covers, two items to a page. */
export function pageRange(items) {
  return { start: items.start >> 1, end: (items.end + 1) >> 1 };
}

/** The pixel width to render at, rounded up to hundreds so a small resize keeps the renders. */
export function renderWidth(width, scale) {
  return Math.ceil((width * scale) / 100) * 100;
}

/** The pages worth rendering for a visible range, nearest first: those on screen, the next two, the one before. */
export function wanted(range, count) {
  const out = [];
  for (let i = range.start; i < range.end; i++) out.push(i);
  out.push(range.end, range.end + 1, range.start - 1);
  return [...new Set(out)].filter(i => i >= 0 && i < count);
}

/** The next zoom step up (+1) or down (-1) from any zoom. */
export function stepZoom(zoom, step) {
  if (step > 0) return ZOOMS.find(z => z > zoom + 1e-9) ?? ZOOMS[ZOOMS.length - 1];
  return [...ZOOMS].reverse().find(z => z < zoom - 1e-9) ?? ZOOMS[0];
}

/** A short, stable folder name for a PDF's path (32-bit FNV-1a). */
export function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** A render's file name: the PDF's change stamp, the render width and the page number. */
export function renderName(stamp, width, index) {
  return `${stamp}-${width}-${index + 1}.png`;
}
