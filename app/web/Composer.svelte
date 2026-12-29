<script lang="ts">
  import type { Advisor, Run, Target, Usage } from '../shared/types';
  import { post } from './api';
  import UsageMeter from './UsageMeter.svelte';

  let { run, bench, usage }: { run: Run; bench: Advisor[]; usage: Usage } = $props();

  let message = $state('');
  let mode = $state<'panel' | 'chair' | 'named'>('panel');
  let named = $state<string[]>([]);
  let bring = $state('');
  let error = $state('');
  let sending = $state(false);
  let focused = $state(false);

  const panel = $derived([...(run.panel?.seats.map((s) => s.agent) ?? []), ...(run.guests ?? [])]);
  const others = $derived(bench.filter((a) => !panel.includes(a.agent)));
  const name = (agent: string) => bench.find((a) => a.agent === agent)?.name ?? agent;
  const full = $derived((usage.fiveHour?.percent ?? 0) >= 100 || (usage.week?.percent ?? 0) >= 100);
  const blocked = $derived(sending || full || !!run.round || (!message.trim() && !bring));
  // Stays small until used, so it does not cover the report.
  const expanded = $derived(focused || !!message || !!bring);
  const hint = $derived(
    mode === 'chair' ? 'The chair sends the researcher to look, and picks who answers.'
      : mode === 'named' ? `Only ${named.map(name).join(', ')} will answer.`
        : 'Everyone on the panel answers. The chair has anything checkable researched first.',
  );

  function pick(agent: string) {
    named = named.includes(agent) ? named.filter((a) => a !== agent) : [...named, agent];
    mode = named.length ? 'named' : 'panel';
  }
  function all(next: 'panel' | 'chair') {
    mode = next;
    named = [];
  }

  async function send() {
    error = '';
    sending = true;
    try {
      const to: Target = mode === 'named' ? named : mode;
      await post('followup', { message, to, bring });
      message = '';
      bring = '';
    } catch (e) {
      error = (e as Error).message;
    }
    sending = false;
  }
</script>

<div class="composer" onfocusin={() => (focused = true)} onfocusout={(e) => (focused = e.currentTarget.contains(e.relatedTarget as Node))}>
  <div class="chips" role="group" aria-label="Who to ask">
    <button class:on={mode === 'panel'} aria-pressed={mode === 'panel'} onclick={() => all('panel')}>@panel</button>
    <button class:on={mode === 'chair'} aria-pressed={mode === 'chair'} onclick={() => all('chair')}>@chair</button>
    {#each panel as agent (agent)}
      <button class:on={named.includes(agent)} aria-pressed={named.includes(agent)} onclick={() => pick(agent)}>@{name(agent)}</button>
    {/each}
    <select aria-label="Bring in another advisor" bind:value={bring} class:on={!!bring}>
      <option value="">+ Bring in an advisor</option>
      {#each others as a (a.agent)}<option value={a.agent}>Bring in {a.name}: {a.vertical}</option>{/each}
    </select>
  </div>
  <textarea aria-label="Your follow-up" rows={expanded ? 4 : 1} maxlength="10000" bind:value={message}
    placeholder={bring ? `A question for ${name(bring)}, or leave empty for a review of the idea` : 'Ask a question, push back on a point, or add something new'}
    onkeydown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !blocked) send(); }}></textarea>
  {#if expanded}
    <p class="small mute">{hint}{bring ? ` ${name(bring)} reviews the idea on their own first, and is not counted in the recommendation.` : ''}</p>
  {/if}
  <div class="row">
    <UsageMeter {usage} />
    <button class="primary" onclick={send} disabled={blocked}>Send</button>
  </div>
  {#if full}<p class="error">A plan limit is used up.</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</div>

<style>
  .composer { position: sticky; bottom: 0; background: var(--card); border: 1px solid var(--edge); border-radius: 14px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 -8px 24px rgb(0 0 0 / 0.35); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chips button, .chips select { font-size: 12px; padding: 4px 10px; border-radius: 14px; width: auto; background: var(--bg); border: 1px solid var(--line); color: var(--mute); }
  .chips .on { background: var(--accent-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
  textarea { resize: vertical; }
  .chips select { max-width: 190px; }
  @media (max-height: 620px) { .composer { position: static; box-shadow: none; } }
  @media (max-width: 600px) { .composer { position: static; box-shadow: none; } }
</style>
