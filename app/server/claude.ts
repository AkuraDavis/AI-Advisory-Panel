// Runs one headless Claude Code task with the user's own sign-in, and reads plan usage.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Limit, Usage } from '../shared/types';
import { ROOT } from './paths';

export function findClaude(): string | null {
  if (process.env.PANEL_CLAUDE_PATH) return process.env.PANEL_CLAUDE_PATH;
  const local = join(homedir(), '.local', 'bin', 'claude.exe');
  if (existsSync(local)) return local;
  try {
    return execFileSync('where', ['claude.exe'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/)[0];
  } catch {
    return null;
  }
}

// No API key and no inherited Claude session settings reach the child, so only the user's sign-in is used.
function cleanEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (/^(ANTHROPIC|CLAUDE)/i.test(k) && k !== 'CLAUDE_CONFIG_DIR') continue;
    env[k] = v;
  }
  env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
  return env;
}

export const usage: Usage = { fiveHour: null, week: null, updatedAt: null };
let onUsage = () => {};
export function watchUsage(fn: () => void) { onUsage = fn; }

function setUsage(fiveHour: Limit | null, week: Limit | null) {
  if (!fiveHour && !week) return;
  usage.fiveHour = fiveHour ?? usage.fiveHour;
  usage.week = week ?? usage.week;
  usage.updatedAt = new Date().toISOString();
  onUsage();
}

function fromRateLimitEvent(info: any) {
  const read = (w: any): Limit | null =>
    typeof w?.utilization === 'number'
      ? { percent: Math.round(w.utilization * 100), resetsAt: w.resetsAt ? new Date(w.resetsAt * 1000).toISOString() : null }
      : null;
  setUsage(read(info?.unifiedWindows?.five_hour), read(info?.unifiedWindows?.seven_day));
}

interface Options {
  args: string[];
  prompt: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  onTool?: (name: string, input: any) => void;
}

function invoke({ args, prompt, signal, timeoutMs = 600_000, onTool }: Options): Promise<{ events: any[]; stderr: string; code: number | null }> {
  const claude = findClaude();
  if (!claude) return Promise.reject(new Error('Claude Code was not found. Install it and sign in.'));
  const script = claude.endsWith('.mjs'); // test stand-in
  const full = [
    ...(script ? [claude] : []),
    '-p', '--output-format', 'stream-json', '--verbose',
    '--strict-mcp-config', '--setting-sources', 'project', '--no-session-persistence', '--permission-mode', 'dontAsk',
    ...args,
  ];
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Stopped'));
    const child = spawn(script ? process.execPath : claude, full, { cwd: ROOT, env: cleanEnv(), windowsHide: true });
    const events: any[] = [];
    let buffer = '', stderr = '', timedOut = false;
    const abort = () => child.kill();
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        let e: any;
        try { e = JSON.parse(line); } catch { continue; }
        events.push(e);
        if (e.type === 'rate_limit_event') fromRateLimitEvent(e.rate_limit_info);
        if (e.type === 'assistant') for (const c of e.message?.content ?? []) if (c.type === 'tool_use') onTool?.(c.name, c.input);
      }
    });
    child.stderr.on('data', (d) => (stderr = (stderr + d).slice(-2000)));
    child.stdin.on('error', () => {});
    child.on('error', (e) => (stderr += e.message));
    child.on('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (signal?.aborted) return reject(new Error('Stopped'));
      if (timedOut) return reject(new Error('Timed out'));
      resolve({ events, stderr: stderr.trim(), code });
    });
    child.stdin.end(prompt); // the prompt goes in on stdin, never on the command line
  });
}

export async function ask<T>(options: Options & { tools: string; schema: object; deny?: string[] }): Promise<T> {
  const { tools, schema, deny = [], args } = options;
  const flags = [...args, '--tools', tools, '--allowedTools', tools, '--json-schema', JSON.stringify(schema)];
  if (deny.length) flags.push('--disallowedTools', ...deny);
  const { events, stderr, code } = await invoke({ ...options, args: flags });
  const result = events.findLast((e) => e.type === 'result');
  if (!result || result.is_error) throw new Error(String(result?.result || stderr || `Claude exited with code ${code}`).slice(0, 400));
  if (!result.structured_output) throw new Error('No structured answer came back');
  return result.structured_output as T;
}

export async function refreshUsage() {
  const { events } = await invoke({ args: [], prompt: '/usage', timeoutMs: 60_000 });
  const limits: any[] = events.find((e) => e.usage_report)?.usage_report?.rate_limits?.limits ?? [];
  const read = (kind: string): Limit | null => {
    const l = limits.find((x) => x.kind === kind);
    return l ? { percent: Math.round(l.percent), resetsAt: l.resets_at ?? null } : null;
  };
  setUsage(read('session'), read('weekly_all'));
}
