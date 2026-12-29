<script lang="ts">
  import { site, type Report } from '../shared/report';
  import ExtLink from './ExtLink.svelte';

  // The evidence behind the report: kept apart so the report stays about what to do.
  let { report }: { report: Report } = $props();
  const R = $derived(report.research);
  const rounds = $derived((report.followups ?? []).filter((u) => u.findings?.length || u.not_found?.length));
  const tone = (s: string) => (s === 'Supported' ? 'good' : s === 'Contradicted' ? 'bad' : s === 'New' ? 'busy' : 'warn');
</script>

<div>
  <h1>{report.name}: research</h1>
  <p class="mute">Findings and sources behind the panel report. Check anything important at its source.</p>
</div>

<div class="card"><h2>Key findings</h2><ul>{#each R.key_findings as f, i (i)}<li>{f}</li>{/each}</ul></div>

<div class="card scroll">
  <h2>Your claims, checked</h2>
  <table>
    <thead><tr><th scope="col">Claim</th><th scope="col">Finding</th><th scope="col">Status</th><th scope="col">Source</th></tr></thead>
    <tbody>{#each R.claims as c, i (i)}<tr><td>{c.claim}</td><td>{c.finding}</td><td><span class="chip {tone(c.status)}">{c.status}</span></td><td><ExtLink url={c.url} label={c.source} /></td></tr>{/each}</tbody>
  </table>
</div>

<div class="card scroll">
  <h2>Competitors and alternatives</h2>
  <table>
    <thead><tr><th scope="col">Name</th><th scope="col">What they offer</th><th scope="col">Price</th><th scope="col">Source</th></tr></thead>
    <tbody>{#each R.competitors as c, i (i)}<tr><td>{c.name}</td><td>{c.offer}</td><td>{c.price}</td><td><ExtLink url={c.url} label={c.source} /></td></tr>{/each}</tbody>
  </table>
</div>

{#if R.unknowns.length}<div class="card"><h2>Could not find out</h2><ul>{#each R.unknowns as u, i (i)}<li>{u}</li>{/each}</ul></div>{/if}

{#each rounds as u (u.number)}
  <div class="card scroll">
    <h2>Follow-up {u.number} research</h2>
    <p class="mute small asked">{u.asked}</p>
    {#if u.findings?.length}
      <table>
        <thead><tr><th scope="col">Finding</th><th scope="col">Status</th><th scope="col">Source</th></tr></thead>
        <tbody>{#each u.findings as f, i (i)}<tr><td>{f.finding}</td><td><span class="chip {tone(f.status)}">{f.status}</span></td><td><ExtLink url={f.url} label={f.source} /></td></tr>{/each}</tbody>
      </table>
    {/if}
    {#if u.not_found?.length}<h3>Could not find out</h3><ul>{#each u.not_found as n, i (i)}<li>{n}</li>{/each}</ul>{/if}
  </div>
{/each}

<div class="card">
  <h2>Sources</h2>
  <h3>Market research</h3>
  <ul class="small">{#each R.sources as s, i (i)}<li><ExtLink url={s.url} label={s.title} /> <span class="mute">{site(s.url)}</span></li>{/each}</ul>
  {#each Object.entries(report.cited) as [name, found] (name)}
    <h3>Cited by {name}</h3>
    <ul class="small">{#each Object.entries(found).sort() as [id, s] (id)}<li>{id} · <ExtLink url={s.url} label={s.title} /></li>{/each}</ul>
  {/each}
</div>

<style>
  ul { margin: 6px 0; padding-left: 20px; }
  li { margin-bottom: 4px; }
  h3 { margin: 12px 0 0; font-size: 14px; }
  .asked { white-space: pre-line; margin-top: 4px; }
  .scroll { overflow-x: auto; overflow-wrap: normal; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 8px; }
  th, td { text-align: left; vertical-align: top; padding: 8px 10px 8px 0; border-bottom: 1px solid var(--line); }
  thead th { font-size: 12px; color: var(--mute); }
</style>
