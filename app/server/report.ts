// Last stage: write the summary, then let the panel-report skill's script compute the decision and check the text.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Run } from '../shared/types';
import { ask } from './claude';
import { APP, ROOT } from './paths';
import { activity, file, has, read, readJson, seated, step, write } from './pipeline';
import * as S from './schemas';

const exec = promisify(execFile);

export const hasReport = (run: Run) => has(run, 'report-data.json');

export async function report(run: Run, signal: AbortSignal) {
  await step('report', 'Report', hasReport(run), async (note) => {
    // report.json may already hold follow-ups, so it is only written when missing.
    if (!has(run, 'report.json')) {
      const agents = seated(run);
      const material = [read(run, 'brief.md'), ...agents.map((a) => read(run, `reviews/${a}.md`)), read(run, 'cross-review.md')].join('\n\n---\n\n');
      const rules = readFileSync(join(ROOT, '.claude', 'skills', 'panel-report', 'SKILL.md'), 'utf8');
      const text = await ask<{ one_liner: string; summary: string[]; dissent: string; action_plan: string[]; assumptions: string[] }>({
        args: ['--model', 'sonnet'], tools: 'Read', schema: S.REPORT, signal, onTool: activity(note),
        prompt: `Write the summary fields of report.json under these rules. Do not read or save files or run anything: the material is below, ` +
          `and you return structured output. Add no new judgments, facts or figures. Write to the founder as "you". ` +
          `"one_liner" is one sentence on what the idea is.\n\n${rules}\n\n<material>\n${material}\n</material>`,
      });
      const local = new Date(run.createdAt).toLocaleDateString('en-CA');
      write(run, 'report.json', {
        name: run.name, date: local, mode: 'without questions', ...text,
        advisors: agents.map((a) => readJson(run, `reviews/${a}.json`)),
        ...(has(run, 'reviews/dissent.json') ? { challenge: readJson(run, 'reviews/dissent.json') } : {}),
        cross_review: readJson(run, 'cross_review.json'),
        qa: [],
        research: readJson(run, 'research.json'),
      });
    }
    note('Checking figures and sources');
    return assemble(run, signal);
  });
}

/** Runs the panel-report script over report.json and says how many things it could not verify. */
export async function assemble(run: Run, signal: AbortSignal) {
    await exec(process.env.PANEL_PYTHON || 'python',
      ['-B', join(APP, 'server', 'assemble.py'), join(ROOT, '.claude', 'skills', 'panel-report', 'scripts'), file(run, '.')],
      { timeout: 60_000, signal, windowsHide: true, env: { ...process.env, PYTHONUTF8: '1' } })
      .catch((e) => { throw new Error(String(e.stderr || e.message).trim().slice(-400)); });
    const flagged = readJson<{ checks: { figures: string[]; sources: string[] } }>(run, 'report-data.json').checks;
    const n = flagged.figures.length + flagged.sources.length;
    run.revision = (run.revision ?? 0) + 1;
    return n ? `Ready, with ${n} item${n > 1 ? 's' : ''} to check` : 'Ready';
}
