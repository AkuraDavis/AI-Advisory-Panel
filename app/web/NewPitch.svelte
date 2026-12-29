<script lang="ts">
  import type { Advisor, Depth, Usage } from '../shared/types';
  import { post } from './api';
  import UsageMeter from './UsageMeter.svelte';

  let { usage, bench }: { usage: Usage; bench: Advisor[] } = $props();
  let pitch = $state(localStorage.getItem('panel-draft') ?? '');
  let depth = $state<Depth>('standard');
  let requested = $state<string[]>([]);
  let error = $state('');
  let sending = $state(false);
  const full = $derived((usage.fiveHour?.percent ?? 0) >= 100 || (usage.week?.percent ?? 0) >= 100);

  $effect(() => localStorage.setItem('panel-draft', pitch));

  async function send() {
    error = '';
    sending = true;
    try {
      await post('runs', { pitch, depth, requested });
      pitch = '';
    } catch (e) {
      error = (e as Error).message;
    }
    sending = false;
  }
</script>

<main class="page">
  <div>
    <h1>What are you building?</h1>
    <p class="mute">Paste a paragraph or a whole plan. The chair reads it and picks three advisors for you to approve.</p>
  </div>
  <div class="card stack">
    <textarea aria-label="Your business plan" rows="12" maxlength="50000" bind:value={pitch}
      placeholder="The problem, who has it, what you sell, how you charge, how you will reach buyers, what you need..."></textarea>
    <fieldset>
      <legend>Research depth</legend>
      {#each ['screen', 'standard', 'deep'] as d (d)}
        <label class="choice" class:on={depth === d}><input type="radio" name="depth" value={d} bind:group={depth} />{d}</label>
      {/each}
    </fieldset>
    <details>
      <summary>Request an advisor {requested.length ? `(${requested.length})` : ''}</summary>
      <div class="bench">
        {#each bench as a (a.agent)}
          <label><input type="checkbox" value={a.agent} bind:group={requested} disabled={requested.length >= 3 && !requested.includes(a.agent)} />
            <span>{a.name} <span class="mute small">{a.vertical}</span></span></label>
        {/each}
      </div>
    </details>
    <div class="row">
      <UsageMeter {usage} />
      <button class="primary" onclick={send} disabled={sending || full || pitch.trim().length < 20}>Send to panel chair</button>
    </div>
    {#if full}<p class="error">A plan limit is used up. Your draft is kept.</p>{/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </div>
  <p class="mute small">Your plan is sent to Anthropic through your local Claude Code sign-in. Research also sends web searches.</p>
</main>

<style>
  .stack { display: flex; flex-direction: column; gap: 14px; }
  textarea { resize: vertical; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; gap: 6px; flex-wrap: wrap; }
  legend { font-size: 12px; font-weight: 600; color: var(--mute); margin-bottom: 6px; padding: 0; }
  .choice { border: 1px solid var(--line); border-radius: 8px; padding: 6px 14px; text-transform: capitalize; cursor: pointer; font-size: 13px; }
  .choice.on { background: var(--line); font-weight: 600; }
  .choice:focus-within { outline: 2px solid var(--accent); }
  .choice input { position: absolute; opacity: 0; width: 0; }
  summary { cursor: pointer; font-size: 13px; color: var(--mute); }
  .bench { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 6px; margin-top: 10px; }
  .bench label { display: flex; gap: 8px; align-items: baseline; }
  .bench input { width: auto; }
</style>
