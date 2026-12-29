import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** Project folder holding .claude/ and runs/. */
export const ROOT = process.env.PANEL_ROOT ? resolve(process.env.PANEL_ROOT) : resolve(APP, '..');
export const RUNS = join(ROOT, 'runs');
