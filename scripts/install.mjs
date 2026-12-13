// Copies the mod into Herdr's mods folder, where Herdr reloads it; its render cache there is left alone.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const home = process.env.HERDR_APP_HOME ?? join(homedir(), '.config', 'herdr-app');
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
console.log(`Installed in ${target}.`);
console.log(`Open a PDF: herdr-app do pane.split '{"direction":"right","mod":"pdf","props":{"file":"/path/to/file.pdf"}}'`);
