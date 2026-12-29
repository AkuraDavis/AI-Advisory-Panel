<script lang="ts">
  import type { Advisor, Run, Usage } from '../shared/types';
  import { post } from './api';
  import UsageMeter from './UsageMeter.svelte';

  let { run, usage, bench }: { run: Run; usage: Usage; bench: Advisor[] } = $props();
  // The suggestion is copied once so live updates do not undo your swaps.
  // svelte-ignore state_referenced_locally
  const suggested = [...run.panel!.seats, run.panel!.reserve];
  let picks = $state(suggested.map((s) => s.agent));
  let error = $state('');
  const distinct = $derived(new Set(picks).size === 4);
  const why = (agent: string) => suggested.find((s) => s.agent === agent)?.why ?? bench.find((a) => a.agent === agent)?.vertical ?? '';

  async function start() {
    error = '';
    await post('panel', { seats: picks.slice(0, 3), reserve: picks[3] }).catch((e) => (error = e.message));
  }
</script>

<main class="page">
  <div>
    <h1>The chair suggests this panel</h1>
    <p class="mute">For {run.name}. Swap anyone before research starts.</p>
    {#if run.panel!.notCovered && run.panel!.notCovered.toLowerCase() !== 'none'}
      <p class="mute small">Not well covered: {run.panel!.notCovered}</p>
    {/if}
  </div>
  {#each picks as agent, i (i)}
    <div class="card seat" class:reserve={i === 3}>
      <label>
        <span class="small mute">{i === 3 ? 'Reserve: argues the other side if all three agree' : `Seat ${i + 1}`}</span>
        <select bind:value={picks[i]}>
          {#each bench as a (a.agent)}<option value={a.agent}>{a.name}</option>{/each}
        </select>
      </label>
      <p class="mute">{why(agent)}</p>
    </div>
  {/each}
  <div class="row">
    <UsageMeter {usage} />
    <button class="primary" onclick={start} disabled={!distinct}>Start the review</button>
  </div>
  {#if !distinct}<p class="error">Choose four different advisors.</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</main>

<style>
  .seat { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
  .seat label { flex: 0 0 240px; display: flex; flex-direction: column; gap: 4px; }
  .seat p { flex: 1 1 300px; font-size: 14px; }
  .reserve { border-style: dashed; border-color: var(--edge); background: none; }
</style>
