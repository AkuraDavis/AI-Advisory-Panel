// End-to-end test of the server and pipeline against the stand-in, in a temporary copy of the project.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = mkdtempSync(join(tmpdir(), 'panel-test-'));
for (const d of ['agents', 'skills']) cpSync(join(app, '..', '.claude', d), join(root, '.claude', d), { recursive: true });
const PORT = 4399, TOKEN = 'test-token', base = `http://127.0.0.1:${PORT}`;
const log = join(root, 'calls.jsonl');

const server = spawn(process.execPath, [join(app, 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(app, 'server', 'index.ts')], {
  env: { ...process.env, PANEL_ROOT: root, PANEL_PORT: String(PORT), PANEL_TOKEN: TOKEN,
    PANEL_CLAUDE_PATH: join(app, 'test', 'fake-claude.mjs'), FAKE_FAIL: 'paul-graham', FAKE_LOG: log, FAKE_DELAY: '150' },
  stdio: ['ignore', 'pipe', 'inherit'],
});

const api = (path, body, headers = {}) => fetch(`${base}/api/${path}`, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { 'x-panel-token': TOKEN, 'content-type': 'application/json', ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
});
async function state() {
  const reader = (await api('events')).body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  while (!buffer.includes('\n\n')) buffer += (await reader.read()).value;
  await reader.cancel();
  return JSON.parse(buffer.split('\n\n')[0].replace(/^data: ?/, ''));
}
async function until(status) {
  for (let i = 0; i < 400; i++) {
    const s = await state();
    if (s.run?.status === status) return s;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Never reached ${status}: ${JSON.stringify((await state()).run?.tasks)}`);
}
const statusWithHost = (host) => new Promise((resolve) => request({ host: '127.0.0.1', port: PORT, path: '/', headers: { host }, agent: false }, (r) => resolve(r.statusCode)).end());
const passed = (name) => console.log('PASS ', name);

try {
  await new Promise((resolve) => server.stdout.once('data', resolve));

  assert.equal((await api('bench', undefined, { 'x-panel-token': 'wrong' })).status, 401);
  assert.equal(await statusWithHost('evil.example'), 403);
  assert.equal((await api('runs', { pitch: 'x'.repeat(40) }, { origin: 'http://evil.example' })).status, 403);
  passed('Wrong token, host and origin are refused');

  assert.ok((await api('bench').then((r) => r.json())).length >= 15, 'the whole bench is listed');
  assert.equal((await api('runs', { pitch: 'UNCLEAR idea that needs one question answered', depth: 'standard', requested: [] })).status, 200);
  await until('needs_input');
  passed('An unclear pitch stops for a question');

  await api('answers', { answers: 'Small landlords.' });
  let s = await until('awaiting_panel');
  assert.equal(s.run.panel.seats.length, 3);
  assert.equal(s.run.id.endsWith('test-idea'), true);
  passed('Brief written and the chair waits for approval');

  assert.equal((await api('panel', { seats: ['mark-cuban', 'mark-cuban', 'paul-graham'], reserve: 'bill-gates' })).status, 409);
  await api('panel', { seats: ['mark-cuban', 'paul-graham', 'patrick-campbell'], reserve: 'barbara-corcoran' });
  s = await until('failed');
  const task = (id) => s.run.tasks.find((t) => t.id === id);
  assert.equal(task('review:paul-graham').status, 'failed');
  assert.equal(task('review:mark-cuban').status, 'done');
  passed('One failed advisor is shown; the others finish');

  await api('retry', {});
  s = await until('done');
  const dir = join(root, 'runs', s.run.id);
  for (const f of ['brief.md', 'panel.md', 'research.md', 'research.json', 'cross-review.md', 'cross_review.json', 'dissent-brief.md', 'reviews/dissent.json',
    'reviews/mark-cuban.md', 'reviews/paul-graham.json', 'reviews/cross-patrick-campbell.json']) assert.ok(existsSync(join(dir, f)), f);
  assert.match(readFileSync(join(dir, 'brief.md'), 'utf8'), /## Original pitch\nUNCLEAR idea/);
  assert.equal(s.run.results.length, 3);
  assert.equal(s.run.results[0].overall, 5);
  assert.equal(s.usage.fiveHour.percent, 40);
  passed('Retry resumes and the full run completes, with dissent for a unanimous panel');

  assert.equal(s.run.hasReport, true);
  const report = await api('report').then((r) => r.json());
  assert.equal(report.decision.verdict, 'Test first');
  assert.equal(report.advisors.length, 3);
  assert.ok(report.challenge.case && report.checks);
  const pdf = await api('report.pdf');
  assert.equal(pdf.status, 200, await pdf.clone().text());
  const bytes = Buffer.from(await pdf.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  assert.ok((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length >= 4, 'several pages');
  assert.equal((await api('research.pdf')).status, 200);
  passed('The report is assembled and exports as a multi-page PDF');

  const calls = readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(calls.filter((c) => c.agent === 'mark-cuban' && c.prompt.startsWith('Assess')).length, 1);
  const research = calls.find((c) => c.args.includes('WebSearch,WebFetch'));
  assert.ok(!research.prompt.includes('UNCLEAR idea') && !research.prompt.includes('Test Idea'));
  for (const c of calls.filter((c) => c.args.includes('--json-schema'))) {
    const tools = c.args[c.args.indexOf('--tools') + 1];
    assert.ok(['Read', 'Read,Glob,Grep', 'WebSearch,WebFetch'].includes(tools), tools);
  }
  passed('Finished steps are not rerun; no write tools; the pitch text stays out of research');

  const roundOver = async () => {
    for (let i = 0; i < 600; i++) {
      const now = await state();
      if (!now.run.round || now.run.round.status !== 'working') return now;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('The round never finished');
  };
  const latest = () => api('report').then((r) => r.json());

  assert.equal((await api('followup', { message: 'x', to: ['bill-gates'] })).status, 409);
  assert.equal((await api('followup', { message: 'Would a flat $19 price do better?', to: 'panel' })).status, 200);
  s = await roundOver();
  assert.equal(s.run.round, undefined, JSON.stringify(s.run.round));
  let r = await latest();
  assert.equal(r.followups.length, 1);
  assert.equal(r.followups[0].responses.length, 3);
  assert.equal(r.followups[0].findings.length, 1);
  assert.equal(r.advisors[0].scores.moat.score, 7);
  assert.equal(r.advisors[0].scores.moat.before, 5);
  assert.deepEqual(r.checks.figures, [], 'a figure the founder states is theirs');
  assert.match(readFileSync(join(dir, 'research.md'), 'utf8'), /## Follow-up 01:/);
  const searched = readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    .filter((c) => c.args.includes('WebSearch,WebFetch')).at(-1);
  assert.ok(!searched.prompt.includes('flat $19') && !searched.prompt.includes('Test Idea'));
  passed('A follow-up to the panel researches, rescores and adds a report section');

  await api('followup', { message: 'What would you do first?', to: ['mark-cuban'], bring: 'bill-gates' });
  s = await roundOver();
  r = await latest();
  assert.deepEqual(r.followups[1].responses.map((x) => x.advisor), ['Mark Cuban', 'Bill Gates']);
  assert.equal(r.guests.length, 1);
  assert.equal(r.guests[0].scores.moat.score, 7);
  assert.equal(r.advisors.length, 3);
  assert.equal(r.decision.basis, 'All three agree.');
  assert.deepEqual(s.run.guests, ['bill-gates']);
  assert.equal((await api('followup', { message: '', to: 'panel', bring: 'bill-gates' })).status, 409);
  passed('A named advisor answers and a new one is brought in without changing the panel decision');

  const asked = s.run.open;
  assert.ok(asked.length >= 1);
  await api('followup/answers', { answers: [{ id: asked[0].id, text: 'Twelve landlords so far.' }] });
  s = await roundOver();
  r = await latest();
  assert.match(r.followups[2].asked, /Twelve landlords/);
  assert.equal(r.followups[2].responses.length, 4);
  assert.ok(!s.run.open.some((q) => q.id === asked[0].id));
  await api('followup/questions', {});
  s = await roundOver();
  assert.ok(s.run.open.some((q) => q.agent === 'bill-gates'));
  passed('Answered questions go to everyone, and the panel can be asked for more');

  await api('followup', { message: 'FAILME: check this', to: 'chair' });
  s = await roundOver();
  assert.equal(s.run.round.status, 'failed');
  assert.equal(s.run.status, 'done', 'the report stays readable');
  assert.equal((await api('followup', { message: 'another', to: 'panel' })).status, 409);
  await api('retry', {});
  s = await roundOver();
  assert.equal(s.run.round, undefined, JSON.stringify(s.run.round));
  assert.equal((await latest()).followups.length, 4);
  assert.equal((await latest()).followups[3].responses.length, 1);
  const again = await api('report.pdf');
  assert.equal(again.status, 200, await again.clone().text());
  passed('A failed round keeps the report, retries, and the PDF still exports');

  await api('close', {});
  await api('runs', { pitch: 'A second idea, long enough to be accepted by the app' });
  assert.equal((await api('runs', { pitch: 'A third idea while the second is still going' })).status, 409);
  await api('stop', {});
  await until('stopped');
  passed('Only one run at a time, and it can be stopped');

  assert.equal((await api('history').then((r) => r.json())).length, 2);
  assert.equal((await api('open', { id: '../../etc' })).status, 409);
  passed('History lists runs and rejects odd run names');
} finally {
  server.kill();
  await new Promise((r) => server.once('close', r));
  rmSync(root, { recursive: true, force: true });
}
