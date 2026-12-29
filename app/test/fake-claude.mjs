// Stand-in for Claude Code used by the tests: same stream format, made-up answers, no network and no plan usage.
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
let prompt = '';
for await (const chunk of process.stdin) prompt += chunk;
const say = (e) => process.stdout.write(JSON.stringify(e) + '\n');
const agent = flag('--agent') ?? 'main';
if (process.env.FAKE_LOG) appendFileSync(process.env.FAKE_LOG, JSON.stringify({ agent, args, prompt }) + '\n');

if (prompt === '/usage') {
  say({ type: 'assistant', message: { content: [] }, usage_report: { rate_limits: { limits: [
    { kind: 'session', percent: 34, resets_at: new Date(Date.now() + 3600e3).toISOString() },
    { kind: 'weekly_all', percent: 51, resets_at: new Date(Date.now() + 3 * 86400e3).toISOString() }] } } });
  say({ type: 'result', is_error: false, result: '' });
  process.exit(0);
}

const schema = JSON.parse(flag('--json-schema'));
say({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: 0.4, resetsAt: 2e9 }, seven_day: { utilization: 0.52, resetsAt: 2e9 } } } });
say({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'brief.md' } }] } });
if (process.env.FAKE_DELAY) await new Promise((r) => setTimeout(r, Number(process.env.FAKE_DELAY)));

// Fail the named advisor's first call once, to exercise retry.
const marker = join(process.cwd(), 'failed-once');
if (process.env.FAKE_FAIL === agent && !existsSync(marker)) {
  writeFileSync(marker, '');
  say({ type: 'result', is_error: true, result: 'Simulated failure' });
  process.exit(1);
}

// A follow-up's research fails once when the founder's message asks for it, to exercise retry.
const marker2 = join(process.cwd(), 'failed-research');
if (prompt.includes('FAILME') && args.includes('WebSearch,WebFetch') && !existsSync(marker2)) {
  writeFileSync(marker2, '');
  say({ type: 'result', is_error: true, result: 'Simulated failure' });
  process.exit(1);
}

function fill(s, key) {
  if (s.enum) return key === 'verdict' ? 'Test first' : s.enum[0];
  if (s.type === 'object') return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, fill(v, k)]));
  if (s.type === 'array') return Array.from({ length: s.minItems ?? 1 }, () => fill(s.items, key));
  if (s.type === 'integer') return 5;
  if (s.type === 'boolean') return false;
  return `Sample ${key} [judgment]`;
}
const out = fill(schema, 'value');
if ('needs_clarification' in out) {
  out.name = 'Test Idea';
  out.brief_markdown = '# Test Idea\n**In one sentence:** a test.\n\n## Problem and customer\nClaimed: something.';
  out.needs_clarification = prompt.includes('UNCLEAR') && !prompt.includes('<founder_answers>');
  if (out.needs_clarification) out.questions = ['Who has the problem?'];
}
if ('seats' in out) {
  const pool = schema.properties.seats.items.properties.agent.enum;
  out.seats = ['mark-cuban', 'paul-graham', 'patrick-campbell'].map((a) => ({ agent: a, why: 'Fits.' }));
  out.reserve = { agent: pool.find((a) => !out.seats.some((s) => s.agent === a)), why: 'Next closest.' };
}
if ('points' in out) out.points = [{ topic: 'Pricing', raised_by: 'Patrick Campbell', point: 'The price is untested.' }];
if ('responses' in out) out.responses = [{ topic: 'Pricing', stance: 'Agrees', comment: 'Yes. [judgment]' }];
if ('takeaways' in out) out.takeaways = [{ topic: 'Pricing', takeaway: 'Test the price.' }];
if (Object.keys(schema.properties).join() === 'questions') out.questions = [`What does ${agent} need to know?`];
if ('research_tasks' in out) out.research_tasks = [prompt.includes('FAILME') ? 'Look up FAILME pricing' : 'Look up what similar tools charge'];
if ('verdict_to' in out) {
  out.verdict_to = 'Test first';
  out.revisions = [{ category: 'moat', to: 7, why: 'New evidence. [research]' }];
  out.questions = [];
}
say({ type: 'result', is_error: false, result: '', structured_output: out });
