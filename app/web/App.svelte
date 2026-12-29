<script lang="ts">
  import type { Advisor, Snapshot } from '../shared/types';
  import { follow, get, post } from './api';
  import NewPitch from './NewPitch.svelte';
  import PanelPick from './PanelPick.svelte';
  import Progress from './Progress.svelte';
  import ReportView from './ReportView.svelte';

  let snapshot = $state.raw<Snapshot | null>(null);
  let connection = $state<'live' | 'lost' | 'unauthorised'>('live');
  let bench = $state.raw<Advisor[]>([]);
  let past = $state.raw<{ id: string; name: string; status: string; createdAt: string }[] | null>(null);
  let error = $state('');

  follow((s) => (snapshot = s), (c) => {
    connection = c;
    if (c === 'live' && !bench.length) get<Advisor[]>('bench').then((b) => (bench = b)).catch(() => {});
  });

  async function togglePast() {
    error = '';
    past = past ? null : await get<NonNullable<typeof past>>('history').catch(() => []);
  }
  async function open(id: string) {
    await post('open', { id }).then(() => (past = null)).catch((e) => (error = e.message));
  }
  async function fresh() {
    error = '';
    await post('close').then(() => (past = null)).catch(() => (error = 'Stop the current run first.'));
  }
</script>

<header>
  <img src="/icon.svg" alt="" width="30" height="30" />
  <strong>Advisory Panel</strong>
  <button onclick={fresh}>New pitch</button>
  <button onclick={togglePast} aria-expanded={!!past}>Past runs</button>
  <span class="mute small right">{connection === 'lost' ? 'Reconnecting' : 'Runs on this PC'}</span>
</header>

{#if error}<p class="error page-note" role="alert">{error}</p>{/if}

{#if connection === 'unauthorised'}
  <main class="page">
    <h1>Open the link from the app window</h1>
    <p class="mute">The server prints a new address each time it starts. Use that one.</p>
  </main>
{:else if past}
  <main class="page">
    <h1>Past runs</h1>
    {#each past as r (r.id)}
      <button class="card row" onclick={() => open(r.id)}>
        <strong>{r.name}</strong>
        <span class="mute small">{new Date(r.createdAt).toLocaleString()} · {r.status.replace('_', ' ')}</span>
      </button>
    {:else}
      <p class="mute">No runs yet.</p>
    {/each}
  </main>
{:else if !snapshot}
  <main class="page"><p class="mute">Connecting</p></main>
{:else if !snapshot.run}
  <NewPitch usage={snapshot.usage} {bench} />
{:else if snapshot.run.status === 'awaiting_panel' && bench.length}
  {#key snapshot.run.id}<PanelPick run={snapshot.run} usage={snapshot.usage} {bench} />{/key}
{:else if snapshot.run.status === 'done' && snapshot.run.hasReport}
  {#key snapshot.run.id}<ReportView run={snapshot.run} {bench} usage={snapshot.usage} />{/key}
{:else}
  <Progress run={snapshot.run} usage={snapshot.usage} {bench} />
{/if}

<style>
  header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 32px; background: var(--card); border-bottom: 1px solid var(--line); }
  header strong { margin-right: 14px; }
  .right { margin-left: auto; }
  .page-note { text-align: center; margin-top: 12px; }
</style>
