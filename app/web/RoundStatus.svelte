<script lang="ts">
  import type { Round, TaskStatus } from '../shared/types';
  import { post } from './api';

  let { round }: { round: Round } = $props();
  let error = $state('');
  const CHIP: Record<TaskStatus, string> = { waiting: '', working: 'busy', done: 'good', failed: 'bad', stopped: 'warn' };
  const act = (path: string) => post(path).then(() => (error = '')).catch((e) => (error = e.message));
</script>

<section class="card stack" aria-live="polite">
  <div class="row">
    <h2>{round.kind === 'questions' ? 'Collecting questions' : `Follow-up ${round.number}`}{round.status === 'working' ? '' : ` ${round.status}`}</h2>
    {#if round.status === 'working'}
      <button onclick={() => act('stop')}>Stop</button>
    {:else}
      <span class="buttons">
        <button onclick={() => act('followup/discard')}>Discard</button>
        <button class="primary" onclick={() => act('retry')}>Retry</button>
      </span>
    {/if}
  </div>
  {#if round.asked}<p class="small mute asked">{round.asked}</p>{/if}
  {#each round.tasks as task (task.id)}
    <div class="row">
      <span><strong>{task.label}</strong> <span class="small mute">{task.detail}</span>{#if task.error}<span class="error"> {task.error}</span>{/if}</span>
      <span class="chip {CHIP[task.status]}">{task.status}</span>
    </div>
  {/each}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  .stack { display: flex; flex-direction: column; gap: 10px; }
  .buttons { display: flex; gap: 8px; }
  .asked { white-space: pre-wrap; max-height: 90px; overflow: auto; }
  .chip { text-transform: capitalize; }
</style>
