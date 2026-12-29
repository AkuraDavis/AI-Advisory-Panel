import type { Snapshot } from '../shared/types';

// The launch token arrives in the address fragment; keep it for this tab and clear the address bar.
if (location.hash.length > 1) {
  sessionStorage.setItem('panel-token', location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
}
const headers = () => ({ 'x-panel-token': sessionStorage.getItem('panel-token') ?? '' });

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api/${path}`, { headers: headers() });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
  return res.json();
}

export async function post(path: string, data: unknown = {}): Promise<void> {
  const res = await fetch(`/api/${path}`, {
    method: 'POST', headers: { ...headers(), 'content-type': 'application/json' }, body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
}

export async function download(path: string, filename: string): Promise<void> {
  const res = await fetch(`/api/${path}`, { headers: headers() });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Live updates. Reconnects if the server restarts or the connection drops. */
export async function follow(onSnapshot: (s: Snapshot) => void, onState: (state: 'live' | 'lost' | 'unauthorised') => void) {
  for (;;) {
    try {
      const res = await fetch('/api/events', { headers: headers() });
      if (res.status === 401) return onState('unauthorised');
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop()!;
        for (const block of blocks) {
          const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
          if (data) { onState('live'); onSnapshot(JSON.parse(data)); }
        }
      }
    } catch { /* retried below */ }
    onState('lost');
    await new Promise((r) => setTimeout(r, 2000));
  }
}
