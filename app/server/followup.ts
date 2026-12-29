// Follow-up rounds, as the follow-up skill lays them out: the chair directs, the researcher looks, the advisors it
// touches answer and may rescore, and the report gains a section. The app starts every agent and writes every file.
import { appendFileSync, mkdirSync, readdirSync } from 'node:fs';
import type { Round, Run, Target } from '../shared/types';
import type { AdvisorReport, Followup, Report } from '../shared/report';
import { bench, title } from './bench';
import { ask } from './claude';
import {
  activity, active, addQuestions, assess, busy, denied, file, guard, has, publicBrief, READ, read, readJson, rules,
  save, seated, step, together, write,
} from './pipeline';
import { assemble, hasReport } from './report';
import * as S from './schemas';

type Saved = Followup['responses'][number] & { questions?: string[] };

const panel = (run: Run) => [...seated(run), ...(run.guests ?? [])];
const today = () => new Date().toLocaleDateString('en-CA');
const reportJson = (run: Run) => readJson<Report>(run, 'report.json');

/** Rules for agents in a follow-up: they may read this run's reviews, but not other runs or the app. */
const limited = (run: Run) => denied(run).filter((r) => !/reviews|cross-review|dissent-brief|research\.json|points/.test(r));

function nextNumber(run: Run) {
  mkdirSync(file(run, 'followups'), { recursive: true });
  const used = [...(reportJson(run).followups ?? []).map((f) => f.number), ...readdirSync(file(run, 'followups')).map((f) => parseInt(f, 10))];
  return Math.max(0, ...used.filter(Number.isFinite)) + 1;
}

const ready = () => {
  const run = active();
  return run && !busy() && run.status === 'done' && !run.round && hasReport(run) ? run : null;
};

export function followUp(message: string, to: Target, bring: string | undefined, answered: string[] = []): boolean {
  const run = ready();
  if (!run) return false;
  const known = new Set(bench().map((a) => a.agent));
  if (bring && (!known.has(bring) || panel(run).includes(bring))) return false;
  if (Array.isArray(to) && !to.every((a) => panel(run).includes(a))) return false;
  if (!message && !bring) return false;
  run.round = { kind: 'followup', number: nextNumber(run), asked: message, to, bring, answered, status: 'working', tasks: [] };
  void go(run);
  return true;
}

export function answerQuestions(answers: { id: string; text: string }[]): boolean {
  const run = active();
  const given = answers.flatMap((a) => {
    const q = run?.open?.find((x) => x.id === a.id);
    return q && a.text.trim() ? [{ q, text: a.text.trim().slice(0, 2000) }] : [];
  });
  if (!given.length) return false;
  const message = `My answers to the advisors' questions:\n` +
    given.map(({ q, text }) => `\n${title(q.agent)} asked: ${q.text}\nMy answer: ${text}`).join('\n');
  return followUp(message, 'panel', undefined, given.map((g) => g.q.id));
}

export function askForQuestions(): boolean {
  const run = ready();
  if (!run) return false;
  run.round = { kind: 'questions', number: 0, asked: '', to: 'panel', answered: [], status: 'working', tasks: [] };
  void go(run);
  return true;
}

export function retryRound(): boolean {
  const run = active();
  if (!run?.round || busy()) return false;
  run.round.status = 'working';
  for (const t of run.round.tasks) if (t.status !== 'done') Object.assign(t, { status: 'waiting', error: undefined });
  void go(run);
  return true;
}

export function discardRound(): boolean {
  const run = active();
  if (!run?.round || busy()) return false;
  // An entry can be left in report.json if only the rebuild failed.
  if (run.round.kind === 'followup') {
    const data = reportJson(run);
    const at = data.followups?.findIndex((f) => f.number === run.round!.number) ?? -1;
    if (at >= 0) {
      data.followups!.splice(at, 1);
      if (run.round.bring) data.guests = data.guests?.filter((g) => g.name !== title(run.round!.bring!));
      write(run, 'report.json', data);
    }
  }
  delete run.round;
  save();
  return true;
}

async function go(run: Run) {
  save();
  await guard(async (signal) => {
    const round = run.round!;
    try {
      if (round.kind === 'questions') await questions(run, signal);
      else await followupRound(run, round, signal);
      delete run.round;
    } catch (e) {
      round.status = signal.aborted ? 'stopped' : 'failed';
      if (!round.tasks.some((t) => t.status === 'failed' || t.status === 'stopped')) {
        round.tasks.push({ id: 'round', label: 'Follow-up', status: 'failed', detail: '', error: e instanceof Error ? e.message : String(e) });
      }
    }
  });
}

async function questions(run: Run, signal: AbortSignal) {
  await together(panel(run).map((agent) =>
    step(`ask:${agent}`, `${title(agent)}'s questions`, false, async (note) => {
      const out = await ask<{ questions: string[] }>({
        args: ['--agent', agent], tools: READ, schema: S.QUESTIONS, signal, deny: limited(run), onTool: activity(note),
        prompt: `The run folder is runs/${run.id}/. Read brief.md, research.md, your review reviews/${agent}.md and anything in followups/. ` +
          `Ask the founder up to three things not yet answered that would move your scores. Plain questions, one thing each.`,
      });
      addQuestions(run, agent, out.questions);
      return out.questions.length ? `${out.questions.length} to answer` : 'Nothing to ask';
    })));
}

async function followupRound(run: Run, round: Round, signal: AbortSignal) {
  const nn = String(round.number).padStart(2, '0');
  const at = (name: string) => `followups/${nn}-${name}`;
  mkdirSync(file(run, 'followups'), { recursive: true });
  const { bring, asked } = round;

  if (bring) {
    await step(`join:${bring}`, `${title(bring)} reviews the idea`, has(run, `reviews/${bring}.json`), (note) => assess(run, bring, signal, note));
  }

  let responders: string[] = [];
  let findings: NonNullable<Followup['findings']> = [];
  let notFound: string[] = [];
  if (asked) {
    // Figures the founder states count as theirs, so the report's figure check accepts them.
    if (!has(run, 'qa.md') || !read(run, 'qa.md').includes(`## Follow-up ${nn}:`)) {
      appendFileSync(file(run, 'qa.md'), `\n## Follow-up ${nn}: from the founder\n${asked}\n`);
    }
    const everyone = bring ? [...panel(run), bring] : panel(run);
    const named = Array.isArray(round.to) ? [...new Set([...round.to, ...(bring ? [bring] : [])])] : bring ? [bring] : null;

    await step('direct', 'Panel chair directs it', has(run, at('direction.json')), async (note) => {
      const out = await ask<{ markdown: string; research_tasks: string[]; responders: string[] }>({
        args: ['--agent', 'panel-chair'], tools: READ, schema: S.direction(everyone), signal, deny: limited(run), onTool: activity(note),
        prompt: `Task 3: direct a follow-up. The run folder is runs/${run.id}/, this is follow-up ${nn}. Return the direction as structured output: ` +
          `the direction file in "markdown", its research tasks in "research_tasks" (empty if nothing can be searched), and who answers in "responders". ` +
          `Research tasks become web searches: never put the working name or anything private in them. ` +
          (named ? `The founder asked for ${named.join(', ')} to answer.` :
            round.to === 'panel' ? 'The founder asked the whole panel.' : 'The founder asked you: choose who needs to answer, or no one if research alone settles it.') +
          `\n\nThe founder's message, word for word:\n<message>\n${asked}\n</message>`,
      });
      write(run, at('direction.md'), out.markdown);
      write(run, at('direction.json'), {
        tasks: out.research_tasks,
        responders: named ?? (round.to === 'panel' ? everyone : [...new Set(out.responders)]),
      });
      return out.research_tasks.length ? `${out.research_tasks.length} things to research` : 'Nothing to search; a matter of judgment';
    });
    const direction = readJson<{ tasks: string[]; responders: string[] }>(run, at('direction.json'));
    responders = direction.responders;

    if (direction.tasks.length) {
      await step('research', 'Researcher looks into it', has(run, at('research.json')), async (note) => {
        const tasks = direction.tasks.map((t, i) => `${i + 1}. ${t.replaceAll(run.name, 'the product')}`).join('\n');
        const out = await ask<{ findings: { task: string; finding: string; status: string; source: string; url: string }[]; not_found: string[] }>({
          args: ['--model', 'sonnet'], tools: 'WebSearch,WebFetch', schema: S.FOLLOWUP_RESEARCH, signal, timeoutMs: 900_000, onTool: activity(note),
          prompt: `Follow the "Follow-up research" section and the evidence and privacy rules of these research rules. You cannot read or save files: ` +
            `return structured output. Research only these tasks.\n\n${rules('market-research')}\n\n<tasks>\n${tasks}\n</tasks>\n\n<brief>\n${publicBrief(run)}\n</brief>`,
        });
        const cell = (s: string) => s.replaceAll('|', '/').replaceAll('\n', ' ');
        if (!read(run, 'research.md').includes(`## Follow-up ${nn}:`)) {
          appendFileSync(file(run, 'research.md'), `\n\n## Follow-up ${nn}: (${today()})\n**Asked:** ${asked}\n\n| Task | Finding | Status | Source |\n|---|---|---|---|\n` +
            out.findings.map((f) => `| ${cell(f.task)} | ${cell(f.finding)} | ${f.status} | ${cell(f.source)} ${f.url} |`).join('\n') +
            `\n\n**Could not find out:** ${out.not_found.join('; ') || 'nothing'}\n`);
        }
        write(run, at('research.json'), out);
        return `${out.findings.length} findings`;
      });
      const found = readJson<{ findings: (NonNullable<Followup['findings']>[number] & { task: string })[]; not_found: string[] }>(run, at('research.json'));
      findings = found.findings.map(({ task: _task, ...f }) => f);
      notFound = found.not_found;
    }

    await together(responders.map((agent) =>
      step(`respond:${agent}`, `${title(agent)} answers`, has(run, at(`${agent}.json`)), async (note) => {
        const current = currentView(run, agent);
        const out = await ask<{
          answer: string; revisions: { category: keyof AdvisorReport['scores']; to: number; why: string }[];
          verdict_to: string; solutions: string[]; still_open: string[]; questions: string[];
        }>({
          args: ['--agent', agent], tools: READ, schema: S.FOLLOWUP, signal, deny: limited(run), onTool: activity(note),
          prompt: `Follow up: read .claude/skills/follow-up/SKILL.md step 3. The run folder is runs/${run.id}/, this is follow-up ${nn}. ` +
            `Read followups/${nn}-direction.md, research.md (including the follow-up section), qa.md, your review reviews/${agent}.md and ` +
            `any earlier files in followups/. Return structured output; list a revision only for a score you change. ` +
            `"questions" is for anything new you need the founder to answer, or empty.\n\n` +
            `Your current verdict: ${current.verdict}. Your current scores: ` +
            Object.entries(current.scores).map(([k, v]) => `${k} ${v.score}`).join(', ') +
            `.\n\nThe founder's message:\n<message>\n${asked}\n</message>`,
        });
        const revisions = out.revisions.filter((v) => v.to !== current.scores[v.category].score)
          .map((v) => ({ category: v.category, from: current.scores[v.category].score, to: v.to, why: v.why }));
        write(run, at(`${agent}.json`), {
          advisor: title(agent), answer: out.answer, revisions, verdict_from: current.verdict, verdict_to: out.verdict_to,
          solutions: out.solutions, still_open: out.still_open, questions: out.questions,
        });
        return revisions.length || out.verdict_to !== current.verdict ? 'Answered and revised a rating' : 'Answered';
      })));
  }

  await step('record', 'Report updated', false, async (note) => {
    const saved = responders.map((a) => readJson<Saved>(run, at(`${a}.json`)));
    const responses = saved.map(({ questions: _q, ...r }) => r);
    if (!has(run, at('summary.json'))) {
      note('Writing what to do now');
      const joined = bring ? read(run, `reviews/${bring}.md`) : '';
      const out = await ask<{ takeaways: string[]; views_differ: string }>({
        args: ['--model', 'sonnet'], tools: 'Read', schema: S.ROUND_SUMMARY, signal, deny: limited(run), onTool: activity(note),
        prompt: `Summarise this follow-up round for the founder ("you"). "takeaways": what you should now do or find out, most important first. ` +
          `"views_differ": only if the difference between the advisors changed, how the views now differ; otherwise an empty string. ` +
          `Add no facts, figures or advice of your own.\n\n${JSON.stringify({ asked, findings, notFound, responses }, null, 2)}\n\n${joined}`,
      });
      write(run, at('summary.json'), out);
    }
    const data = reportJson(run);
    if (bring && !data.guests?.some((g) => g.name === title(bring))) (data.guests ??= []).push(readJson(run, `reviews/${bring}.json`));
    const entry: Followup = {
      number: round.number, date: today(), asked: asked || `Bring in ${title(bring!)} to review the idea.`,
      findings, not_found: notFound, responses, ...readJson<{ takeaways: string[]; views_differ: string }>(run, at('summary.json')),
    };
    data.followups = [...(data.followups ?? []).filter((f) => f.number !== round.number), entry];
    write(run, 'report.json', data);
    const detail = await assemble(run, signal);
    if (bring) {
      run.guests = [...new Set([...(run.guests ?? []), bring])];
      addQuestions(run, bring, readJson<{ questions?: string[] }>(run, `reviews/${bring}.json`).questions);
    }
    run.open = (run.open ?? []).filter((q) => !round.answered.includes(q.id));
    responders.forEach((a, i) => addQuestions(run, a, saved[i].questions));
    return detail;
  });
}

function currentView(run: Run, agent: string): Pick<AdvisorReport, 'verdict' | 'scores'> {
  const data = readJson<Report>(run, 'report-data.json');
  return [...data.advisors, ...(data.guests ?? [])].find((a) => a.name === title(agent)) ?? readJson(run, `reviews/${agent}.json`);
}
