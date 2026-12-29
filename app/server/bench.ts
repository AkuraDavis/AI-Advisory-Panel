// The bench and each advisor's weights, read from the project's own files. Never written.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Advisor } from '../shared/types';
import { ROOT } from './paths';

export const CATEGORIES = ['problem', 'market', 'model', 'moat', 'gtm', 'execution'] as const;
export type Category = (typeof CATEGORIES)[number];
const LABELS: Record<Category, RegExp> = {
  problem: /Problem (\d+)/, market: /Market (\d+)/, model: /Model (\d+)/,
  moat: /Moat (\d+)/, gtm: /Go-to-market (\d+)/, execution: /Execution (\d+)/,
};

export const title = (agent: string) => agent.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

export function bench(): Advisor[] {
  const roster = readFileSync(join(ROOT, '.claude', 'skills', 'advisor-review', 'roster.md'), 'utf8');
  return [...roster.matchAll(/^\| ([a-z]+(?:-[a-z]+)+) \| ([^|]+) \|/gm)]
    .filter((m) => existsSync(join(ROOT, '.claude', 'agents', `${m[1]}.md`)))
    .map((m) => ({ agent: m[1], name: title(m[1]), vertical: m[2].trim() }));
}

export function weights(agent: string): Record<Category, number> {
  const text = readFileSync(join(ROOT, '.claude', 'agents', `${agent}.md`), 'utf8');
  const line = text.split(/^## Weights\s*$/m)[1]?.trim().split('\n')[0] ?? '';
  const out = Object.fromEntries(CATEGORIES.map((c) => [c, Number(line.match(LABELS[c])?.[1])])) as Record<Category, number>;
  if (CATEGORIES.reduce((sum, c) => sum + out[c], 0) !== 100) throw new Error(`${agent}: weights must total 100`);
  return out;
}

export const overall = (scores: Record<Category, { score: number }>, w: Record<Category, number>) =>
  Math.round(CATEGORIES.reduce((sum, c) => sum + scores[c].score * w[c], 0) / 10) / 10;
