<script lang="ts">
  import type { Limit, Usage } from '../shared/types';
  import { post } from './api';

  let { usage }: { usage: Usage } = $props();
  let checking = $state(false);

  const colour = (p: number) => (p >= 100 ? 'var(--rust)' : p >= 80 ? 'var(--amber)' : 'var(--accent)');
  const when = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    const near = d.getTime() - Date.now() < 20 * 3600_000;
    return `resets ${d.toLocaleString([], near ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short' })}`;
  };
  const rows = $derived(
    ([['5-hour', usage.fiveHour], ['Week', usage.week]] as [string, Limit | null][]).filter((r): r is [string, Limit] => !!r[1]),
  );
  async function refresh() {
    checking = true;
    await post('usage').catch(() => {});
    checking = false;
  }
</script>

<div class="meters">
  {#each rows as [label, limit] (label)}
    <div class="meter">
      <strong>{label}</strong>
      <span class="track" role="img" aria-label="{label} limit {limit.percent} percent used">
        <span style:width="{Math.min(limit.percent, 100)}%" style:background={colour(limit.percent)}></span>
      </span>
      <span>{limit.percent}% · {when(limit.resetsAt)}</span>
    </div>
  {:else}
    <span class="meter">Plan usage unavailable</span>
  {/each}
  <button class="refresh" onclick={refresh} disabled={checking}>{checking ? 'Checking' : 'Refresh'}</button>
  {#if rows.some(([, l]) => l.percent >= 80)}
    <span class="warning">Close to a limit. A full run may not finish.</span>
  {/if}
</div>

<style>
  .meters { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; }
  .meter { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--mute); font-variant-numeric: tabular-nums; }
  .track { width: 72px; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .track span { display: block; height: 100%; }
  .refresh { font-size: 12px; padding: 2px 8px; color: var(--mute); }
  .warning { flex-basis: 100%; font-size: 12px; color: var(--amber); font-weight: 600; }
</style>
