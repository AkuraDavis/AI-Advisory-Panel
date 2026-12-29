<script lang="ts">
  import type { Advisor, Run, TaskStatus, Usage } from '../shared/types';
  import { post } from './api';
  import UsageMeter from './UsageMeter.svelte';

  let { run, usage, bench }: { run: Run; usage: Usage; bench: Advisor[] } = $props();
  let reply = $state('');
  let error = $state('');
  const name = (agent: string) => bench.find((a) => a.agent === agent)?.name ?? agent;
  const look: Record<TaskStatus, string> = { waiting: '', working: 'busy', done: 'good', failed: 'bad', stopped: 'warn' };
  const tone = (v: string) => (v === 'Ready to build' ? 'good' : v === 'Test first' ? 'warn' : 'bad');
  const heading = $derived(
    ({ working: 'The panel is working', needs_input: 'The chair needs one thing first', failed: 'Part of the run failed',
      stopped: 'The run is stopped', done: 'The review is complete', awaiting_panel: '' })[run.status],
  );
  const act = async (path: string, data?: unknown) => {
    error = '';
    await post(path, data).catch((e) => (error = e.message));
  };
</script>

<main class="page">
  <div>
    <h1>{heading}</h1>
    <p class="mute">{run.name} · Advisors work separately and cannot see each other's reviews.</p>
  </div>

  {#if run.status === 'needs_input'}
    <div class="card stack">
      <ul>{#each run.questions as q (q)}<li>{q}</li>{/each}</ul>
      <textarea aria-label="Your answer" rows="4" bind:value={reply}></textarea>
      <div class="row"><span></span><button class="primary" disabled={!reply.trim()} onclick={() => act('answers', { answers: reply })}>Send answer</button></div>
    </div>
  {/if}

  <div class="card tasks" aria-live="polite">
    {#each run.tasks as t (t.id)}
      <div class="task">
        <div>
          <strong>{t.label}</strong>
          <div class="small mute">{t.status === 'waiting' ? 'Waiting' : t.status === 'failed' || t.status === 'stopped' ? t.error : t.detail}</div>
        </div>
        <span class="chip {look[t.status]}">{t.status}</span>
      </div>
    {/each}
  </div>

  {#if run.results.length}
    <h2>Verdicts {run.status === 'done' ? '' : '(before cross-review)'}</h2>
    {#each run.results as r (r.agent)}
      <div class="card">
        <div class="row">
          <strong>{name(r.agent)} <span class="small mute">simulated</span></strong>
          <span><span class="score">{r.overall.toFixed(1)}</span> <span class="chip {tone(r.verdict)}">{r.verdict}</span></span>
        </div>
        <p class="mute">{r.assessment}</p>
      </div>
    {/each}
    <p class="small mute">AI simulations modelled on published work. Not the named people's opinions.</p>
  {/if}

  {#if run.status === 'done' && !run.hasReport}
    <div class="row">
      <p class="small mute">This run finished without a report.</p>
      <button class="primary" onclick={() => act('retry')}>Build the report</button>
    </div>
  {/if}

  <div class="row">
    <UsageMeter {usage} />
    {#if run.status === 'working'}
      <button onclick={() => act('stop')}>Stop the run</button>
    {:else}
      <span class="actions">
        {#if run.status === 'failed' || run.status === 'stopped'}<button class="primary" onclick={() => act('retry')}>Retry unfinished steps</button>{/if}
        <button onclick={() => act('close')}>New pitch</button>
      </span>
    {/if}
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</main>

<style>
  .stack { display: flex; flex-direction: column; gap: 12px; }
  ul { margin: 0; padding-left: 20px; }
  .tasks { padding-block: 4px; }
  .task { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .task:last-child { border-bottom: 0; }
  .task > div { min-width: 0; overflow-wrap: anywhere; }
  .task .chip { text-transform: capitalize; }
  .score { font-size: 22px; font-weight: 700; margin-right: 8px; }
  .actions { display: flex; gap: 8px; }
</style>
