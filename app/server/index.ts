// Local server: listens on 127.0.0.1 only, and every API call needs this launch's token.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { serve } from '@hono/node-server';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { streamSSE } from 'hono/streaming';
import type { Depth, Snapshot, Target } from '../shared/types';
import { bench } from './bench';
import { findClaude, refreshUsage, usage, watchUsage } from './claude';
import { APP } from './paths';
import * as pipeline from './pipeline';
import * as followup from './followup';
import { toPdf } from './pdf';
import { hasReport } from './report';

const PORT = Number(process.env.PANEL_PORT) || 4317;
const TOKEN = process.env.PANEL_TOKEN || randomBytes(24).toString('base64url');
const HOSTS = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
const DIST = join(APP, 'dist');
// One background for the life of this launch.
const SCENES = ['a-tower-night', 'b-teal-haze', 'c-dusk-fuji'];
const SCENE = SCENES[randomInt(SCENES.length)];

const listeners = new Set<() => void>();
const broadcast = () => listeners.forEach((fn) => fn());
pipeline.watch(broadcast);
watchUsage(broadcast);

const app = new Hono();

app.use('*', async (c, next) => {
  // Refusing other Host names stops DNS rebinding.
  if (!HOSTS.includes(c.req.header('host') ?? '')) return c.text('Forbidden', 403);
  const origin = c.req.header('origin');
  if (origin && !HOSTS.some((h) => origin === `http://${h}`)) return c.text('Forbidden', 403);
  c.header('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'no-referrer');
  await next();
});

app.use('/api/*', async (c, next) => {
  const given = Buffer.from(c.req.header('x-panel-token') ?? '');
  const expected = Buffer.from(TOKEN);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return c.json({ error: 'Unauthorised' }, 401);
  await next();
});
app.use('/api/*', bodyLimit({ maxSize: 200 * 1024 }));

const snapshot = (): Snapshot => {
  const run = pipeline.active();
  return { run: run && { ...run, hasReport: hasReport(run) }, usage };
};
const reportData = () => {
  const run = pipeline.active();
  return run && hasReport(run) ? pipeline.readJson(run, 'report-data.json') : null;
};
const body = async (c: Context): Promise<any> => c.req.json().catch(() => ({}));
const reply = (c: Context, ok: boolean) => (ok ? c.json({ ok: true }) : c.json({ error: 'Not possible right now' }, 409));

app.get('/api/bench', (c) => c.json(bench()));
app.get('/api/report', (c) => {
  const data = reportData();
  return data ? c.json(data) : c.json({ error: 'No report yet' }, 404);
});
for (const kind of ['report', 'research'] as const) app.get(`/api/${kind}.pdf`, async (c) => {
  const data = reportData();
  if (!data) return c.json({ error: 'No report yet' }, 404);
  try {
    const pdf = await toPdf(data, kind);
    writeFileSync(pipeline.file(pipeline.active()!, `${kind}.pdf`), pdf);
    return c.body(new Uint8Array(pdf), 200, { 'Content-Type': 'application/pdf' });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : 'The PDF could not be made' }, 500);
  }
});
app.get('/api/history', (c) => c.json(pipeline.history()));

app.get('/api/events', (c) =>
  streamSSE(c, async (stream) => {
    let changed = true, wake = () => {};
    const notify = () => { changed = true; wake(); };
    listeners.add(notify);
    stream.onAbort(() => { listeners.delete(notify); wake(); });
    while (!stream.aborted) {
      if (changed) {
        changed = false;
        await stream.writeSSE({ data: JSON.stringify(snapshot()) });
      }
      if (!changed) await new Promise<void>((resolve) => { wake = resolve; setTimeout(resolve, 20_000); });
    }
    listeners.delete(notify);
  }));

app.post('/api/runs', async (c) => {
  const { pitch, depth, requested } = await body(c);
  if (pipeline.busy()) return c.json({ error: 'A run is already going' }, 409);
  if (typeof pitch !== 'string' || pitch.trim().length < 20) return c.json({ error: 'Describe the idea in a sentence or more' }, 400);
  if (pitch.length > 50_000) return c.json({ error: 'The plan is too long' }, 400);
  const known = new Set(bench().map((a) => a.agent));
  pipeline.start(
    pitch.trim(),
    (['screen', 'standard', 'deep'].includes(depth) ? depth : 'standard') as Depth,
    Array.isArray(requested) ? requested.filter((a) => known.has(a)).slice(0, 3) : [],
  );
  return c.json({ ok: true });
});

app.post('/api/open', async (c) => reply(c, pipeline.open(String((await body(c)).id))));
app.post('/api/close', (c) => reply(c, pipeline.close()));
app.post('/api/answers', async (c) => {
  const { answers } = await body(c);
  return reply(c, typeof answers === 'string' && !!answers.trim() && pipeline.answer(answers.trim().slice(0, 10_000)));
});
app.post('/api/panel', async (c) => {
  const { seats, reserve } = await body(c);
  return reply(c, Array.isArray(seats) && typeof reserve === 'string' && pipeline.approve(seats.map(String), reserve));
});
app.post('/api/retry', (c) => reply(c, pipeline.active()?.round ? followup.retryRound() : pipeline.retry()));
app.post('/api/followup', async (c) => {
  const { message, to, bring } = await body(c);
  const target: Target | null = to === 'panel' || to === 'chair' ? to : Array.isArray(to) && to.length ? to.map(String) : null;
  if (typeof message !== 'string' || message.length > 10_000 || !target) return c.json({ error: 'Write a message of up to 10,000 characters' }, 400);
  return reply(c, followup.followUp(message.trim(), target, typeof bring === 'string' && bring ? bring : undefined));
});
app.post('/api/followup/answers', async (c) => {
  const { answers } = await body(c);
  return reply(c, Array.isArray(answers) && followup.answerQuestions(answers.filter((a) => typeof a?.id === 'string' && typeof a?.text === 'string')));
});
app.post('/api/followup/questions', (c) => reply(c, followup.askForQuestions()));
app.post('/api/followup/discard', (c) => reply(c, followup.discardRound()));
app.post('/api/stop', (c) => reply(c, pipeline.stop()));
app.post('/api/usage', async (c) => {
  await refreshUsage().catch(() => {});
  return c.json(usage);
});

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};
app.get('/background.svg', (c) => {
  const full = join(DIST, 'backgrounds', `${SCENE}.svg`);
  if (!existsSync(full)) return c.text('Not found', 404);
  return c.body(new Uint8Array(readFileSync(full)), 200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
});
app.get('*', (c) => {
  const path = c.req.path === '/' ? 'index.html' : c.req.path.slice(1);
  const full = normalize(join(DIST, path));
  if (!full.startsWith(DIST + sep) || !TYPES[extname(full)] || !existsSync(full)) return c.text('Not found', 404);
  return c.body(new Uint8Array(readFileSync(full)), 200, { 'Content-Type': TYPES[extname(full)] });
});

serve({ fetch: app.fetch, port: PORT, hostname: '127.0.0.1' }, () => {
  // The token travels in the fragment, which the browser never sends to any server.
  console.log(`\nAdvisory Panel is running. Open:\n\n  http://127.0.0.1:${PORT}/#${TOKEN}\n`);
  if (!findClaude()) console.log('Claude Code was not found. Install it and sign in before starting a run.\n');
  else void refreshUsage().catch(() => {});
});
