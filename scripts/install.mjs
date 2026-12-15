// Copies the mod into Herdr's mods folder, where Herdr reloads it; its render cache there is left alone.
// Then the Files panel: its preview shows text read-only, so a copy of it (my-files) opens a click's PDF in
// the PDF viewer and a text file in NeoVim, with Preview on Markdown's right-click; Herdr replaces its own
// mods and layouts on every start, so the layout on screen, or a personal copy of it, points at the copy.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const home = process.env.HERDR_APP_HOME ?? join(homedir(), '.config', 'herdr-app');
const FILES = 'my-files';
const SHIPPED_LAYOUTS = ['main', 'terminals', 'win98'];
const FILES_EDITS = [
  ['import { spaces, panes, focused, exec, readTextFile, watchFolder, theme, settings, window, props } from "herdr";',
    'import { spaces, panes, focused, exec, readTextFile, watchFolder, theme, settings, window, props } from "herdr";\n' +
    'import { openFile, withMenu } from "./viewers.js";'],
  ['.on_click((_e, cx) => entry.dir ? this.toggle(path, cx) : this.show(path, cx))',
    '.on_click((_e, cx) => entry.dir ? this.toggle(path, cx) : (!this.on && openFile(under(this.root, path), cx, acx => this.show(path, acx))) || this.show(path, cx))'],
  // The row becomes the trigger of its right-click menu: one edit opens the call, one closes it.
  ['out.push(h_flex().id(`file-${path}`)',
    'out.push(withMenu(!this.on && !entry.dir ? under(this.root, path) : null, t, h_flex().id(`file-${path}`)'],
  ['.child(mark))));', '.child(mark)))));'],
  // A pane that isn't a terminal (a PDF, Tasks) has no folder, and the panel would jump to the space's
  // folder, so it keeps the folder a terminal in that space last gave it.
  ['function location() {', 'const lastFolder = new Map();\n\nfunction location() {'],
  ['  return { cwd: pane?.cwd || f?.cwd || space?.folder, on, space: space?.id };',
    '  const live = pane?.cwd || f?.cwd;\n' +
    '  if (live) lastFolder.set(space?.id, { cwd: live, on });\n' +
    '  return { ...(live ? { cwd: live, on } : lastFolder.get(space?.id) ?? { cwd: space?.folder, on }), space: space?.id };'],
];

const herdr = (...args) => execFileSync('herdr-app', args, { encoding: 'utf8' });

function* nodes(node) {
  if (!node || typeof node !== 'object') return;
  yield node;
  for (const value of Object.values(node)) yield* nodes(value);
}

function installMod() {
  const target = join(home, 'mods', 'pdf');
  mkdirSync(target, { recursive: true });
  for (const file of readdirSync('mods/pdf').filter(name => /\.(js|json|svg)$/.test(name))) {
    copyFileSync(join('mods/pdf', file), join(target, file));
  }
  for (const tool of ['pdfinfo', 'pdftoppm']) {
    try {
      execFileSync('sh', ['-c', `command -v ${tool}`], { stdio: 'ignore' });
    } catch {
      console.warn(`${tool} is missing: install poppler-utils (sudo apt install poppler-utils).`);
    }
  }
  console.log(`Installed the PDF pane in ${target}.`);
}

function installFiles() {
  const copy = join(home, 'mods', FILES), main = join(copy, 'main.js');
  // Edits go into a fresh clone only, so a copy made with other edits is cloned again.
  const stale = existsSync(main) && !FILES_EDITS.every(([, to]) => readFileSync(main, 'utf8').includes(to));
  if (stale) rmSync(copy, { recursive: true, force: true });
  const fresh = !existsSync(copy);
  if (fresh) herdr('do', 'mod.clone', JSON.stringify({ name: 'files', as: FILES }));

  const viewers = { pdf: 'pdf' };
  const previews = existsSync(join(home, 'mods', 'herdr-md')) ? { md: 'herdr-md', markdown: 'herdr-md' } : {};
  // viewers.js goes in before the edited main.js, which imports it.
  writeFileSync(join(copy, 'viewers.js'), readFileSync('files-panel/viewers.js', 'utf8')
    .replace(/^const VIEWERS = .*$/m, `const VIEWERS = ${JSON.stringify(viewers)};`)
    .replace(/^const PREVIEWS = .*$/m, `const PREVIEWS = ${JSON.stringify(previews)};`));

  if (fresh) {
    const file = main;
    let code = readFileSync(file, 'utf8');
    for (const [from, to] of FILES_EDITS) {
      if (code.split(from).length !== 2) {
        // An unedited copy would be kept by every later install, so it goes.
        rmSync(copy, { recursive: true, force: true });
        throw new Error(`Herdr's Files panel changed: ${file} doesn't have exactly one\n  ${from}`);
      }
      code = code.replace(from, () => to);
    }
    writeFileSync(file, code);
  }

  let name = JSON.parse(herdr('status')).layout;
  if (SHIPPED_LAYOUTS.includes(name)) {
    const mine = `my-${name}`;
    // Cloning also switches the window to the copy.
    if (!existsSync(join(home, 'layouts', `${mine}.json`))) herdr('do', 'layout.clone', JSON.stringify({ name, as: mine }));
    name = mine;
  }
  const layoutFile = join(home, 'layouts', `${name}.json`);
  const layout = JSON.parse(readFileSync(layoutFile, 'utf8'));
  let found = 0;
  for (const node of nodes(layout)) {
    if (node.mod === 'files' || node.mod === FILES) {
      node.mod = FILES;
      found++;
    }
  }
  if (!found) {
    console.warn(`${layoutFile} has no Files panel to point at ${FILES}.`);
    return;
  }
  writeFileSync(layoutFile, `${JSON.stringify(layout, null, 2)}\n`);
  const preview = Object.keys(previews).length ? `, and Preview on a right-click for ${Object.keys(previews).join(', ')}` : '';
  console.log(`The Files panel in ${layoutFile} opens PDFs in the PDF viewer and text files in NeoVim${preview}.`);
}

installMod();
try {
  installFiles();
} catch (e) {
  console.error(`The Files panel was left as it was: ${e.message}`);
  console.error('Start Herdr if it is not running, then run the install again.');
  process.exitCode = 1;
}
