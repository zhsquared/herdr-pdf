import assert from "node:assert/strict";
import { test } from "node:test";
import { hash, pageHeights, pageRange, pageWidth, parsePdfinfo, renderName, renderWidth, splitPages, stepZoom, wanted } from "../mods/pdf/pages.js";

const INFO = `Pages:           3
Page    1 size:  612 x 792 pts (letter)
Page    1 rot:   0
Page    2 size:  612 x 792 pts (letter)
Page    2 rot:   90
Page    3 size:  595.276 x 841.89 pts (A4)
Page    3 rot:   0
`;

test("parsePdfinfo reads each page, swapping a turned page's sides", () => {
  assert.deepEqual(parsePdfinfo(INFO), [{ w: 612, h: 792 }, { w: 792, h: 612 }, { w: 595.276, h: 841.89 }]);
});

test("parsePdfinfo gives a page it didn't list the size before it, and nothing without a page count", () => {
  assert.deepEqual(parsePdfinfo("Pages: 2\nPage    1 size:  100 x 200 pts\n"), [{ w: 100, h: 200 }, { w: 100, h: 200 }]);
  assert.deepEqual(parsePdfinfo("Syntax Error"), []);
});

test("pageWidth fills the pane less its margins, times the zoom", () => {
  assert.equal(pageWidth(624, 1), 600);
  assert.equal(pageWidth(624, 1.5), 900);
  assert.equal(pageWidth(50, 1), 100);
});

test("pageHeights keeps each page's shape", () => {
  assert.deepEqual(pageHeights([{ w: 612, h: 792 }, { w: 792, h: 612 }], 612), [792, 473]);
});

test("renderWidth rounds up to hundreds", () => {
  assert.equal(renderWidth(601, 1), 700);
  assert.equal(renderWidth(600, 2), 1200);
});

test("wanted puts the visible pages first, then the next two and the one before", () => {
  assert.deepEqual(wanted({ start: 2, end: 4 }, 10), [2, 3, 4, 5, 1]);
  assert.deepEqual(wanted({ start: 0, end: 2 }, 2), [0, 1]);
});

test("stepZoom moves between the zoom steps and stops at the ends", () => {
  assert.equal(stepZoom(1, 1), 1.25);
  assert.equal(stepZoom(1, -1), 0.75);
  assert.equal(stepZoom(1.1, -1), 1);
  assert.equal(stepZoom(3, 1), 3);
  assert.equal(stepZoom(0.5, -1), 0.5);
});

test("hash is stable and eight hex digits; renderName joins stamp, width and page", () => {
  assert.equal(hash("/a/b.pdf"), hash("/a/b.pdf"));
  assert.notEqual(hash("/a/b.pdf"), hash("/a/c.pdf"));
  assert.match(hash("/a/b.pdf"), /^[0-9a-f]{8}$/);
  assert.equal(renderName("1765-42", 700, 0), "1765-42-700-1.png");
});

test("splitPages cuts a page taller than the screen after one screenful, and keeps the total", () => {
  assert.deepEqual(splitPages([100, 50], 80), [80, 32, 62, 0]);
  assert.deepEqual(splitPages([100], 0), [112, 0]);
});

test("pageRange turns list items into pages", () => {
  assert.deepEqual(pageRange({ start: 3, end: 6 }), { start: 1, end: 3 });
  assert.deepEqual(pageRange({ start: 0, end: 1 }), { start: 0, end: 1 });
});
