<script lang="ts">
  import type { Advisor, Run } from '../shared/types';
  import { post } from './api';

  let { run, bench }: { run: Run; bench: Advisor[] } = $props();
  let answers = $state<Record<string, string>>({});
  let error = $state('');
  let sending = $state(false);

  const open = $derived(run.open ?? []);
  const name = (agent: string) => bench.find((a) => a.agent === agent)?.name ?? agent;
  const given = $derived(open.filter((q) => answers[q.id]?.trim()).map((q) => ({ id: q.id, text: answers[q.id] })));

  async function act(path: string, data: unknown = {}) {
    error = '';
    sending = true;
    try {
      await post(path, data);
    } catch (e) {
      error = (e as Error).message;
    }
    sending = false;
  }
</script>

<section id="questions" class="card stack">
  <h2>Questions for you</h2>
  {#if open.length}
    <p class="small mute">Answer any of them. Your answers go to the whole panel, who may change their scores.</p>
    {#each open as q (q.id)}
      <label>
        <span><strong>{name(q.agent)}</strong> <span class="small mute">simulated</span><br />{q.text}</span>
        <textarea rows="2" maxlength="2000" bind:value={answers[q.id]} placeholder="Leave empty to skip"></textarea>
      </label>
    {/each}
    <button class="primary" disabled={sending || !!run.round || !given.length} onclick={() => act('followup/answers', { answers: given })}>
      Send {given.length || ''} {given.length === 1 ? 'answer' : 'answers'} to the panel
    </button>
  {:else}
    <p class="small mute">No questions are waiting.</p>
    <button disabled={sending || !!run.round} onclick={() => act('followup/questions')}>Ask the panel for questions</button>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  .stack { display: flex; flex-direction: column; gap: 12px; }
  label { display: flex; flex-direction: column; gap: 6px; }
  button { align-self: flex-start; }
  textarea { resize: vertical; }
</style>
