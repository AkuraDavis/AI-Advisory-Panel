<script lang="ts">
  import { CATS, DISCLAIMER, type Report } from '../shared/report';
  import type { Advisor, Run, Usage } from '../shared/types';
  import { download, get, post } from './api';
  import Cited from './Cited.svelte';
  import ExtLink from './ExtLink.svelte';
  import Composer from './Composer.svelte';
  import ResearchView from './ResearchView.svelte';
  import Questions from './Questions.svelte';
  import RoundStatus from './RoundStatus.svelte';

  let { run, bench, usage }: { run: Run; bench: Advisor[]; usage: Usage } = $props();
  let report = $state.raw<Report | null>(null);
  let error = $state('');
  let exporting = $state(false);
  let view = $state<'report' | 'research'>('report');
  const show = (next: 'report' | 'research') => {
    view = next;
    window.scrollTo(0, 0);
  };
  let open = $state<Record<string, boolean>>({});

  // Reload each time a follow-up rebuilds the report.
  const revision = $derived(run.revision ?? 0);
  $effect(() => {
    void revision;
    get<Report>('report').then((r) => (report = r)).catch((e) => (error = e.message));
  });
  const everyone = $derived(report ? [...report.advisors, ...(report.guests ?? [])] : []);
  const isGuest = (name: string) => !!report?.guests?.some((g) => g.name === name);

  const tone = (v: string) =>
    v === 'New' ? 'busy' : v === 'Ready to build' || v === 'Agrees' || v === 'Supported' ? 'good' : v === 'Test first' || v === 'Partly agrees' || v === 'Unverified' ? 'warn' : 'bad';
  const checkCount = $derived(report ? report.checks.figures.length + report.checks.sources.length : 0);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  const sections = $derived(
    report
      ? ([
          ['recommendation', 'Recommendation'], ['advisors', 'Advisors'], ['scores', 'Scores'], ['next', 'Next steps'],
          ...(report.challenge?.case ? [['challenge', 'The other side']] : []),
          ['cross', 'Cross-review'], ['solutions', 'Solutions'],
          ...(report.followups?.length ? [['followups', 'Follow-ups']] : []),
          ['questions', 'Questions for you'],
        ] as [string, string][])
      : [],
  );

  async function exportPdf() {
    error = '';
    exporting = true;
    try {
      const slug = report!.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'panel';
      await download(`${view}.pdf`, `${slug}-${view === 'research' ? 'research' : 'panel-report'}-${report!.date}.pdf`);
    } catch (e) {
      error = (e as Error).message;
    }
    exporting = false;
  }
</script>

{#if !report}
  <main class="page"><p class={error ? 'error' : 'mute'}>{error || 'Loading the report'}</p></main>
{:else}
  <div class="layout">
    <nav aria-label="Report sections">
      <div class="tabs" role="group" aria-label="Which report">
        <button aria-pressed={view === 'report'} onclick={() => show('report')}>Report</button>
        <button aria-pressed={view === 'research'} onclick={() => show('research')}>Research</button>
      </div>
      {#if view === 'report'}
        {#each sections as [id, label] (id)}<button class="link" onclick={() => jump(id)}>{label}</button>{/each}
      {/if}
      <button class="primary" onclick={exportPdf} disabled={exporting}>{exporting ? 'Making the PDF' : view === 'research' ? 'Export research PDF' : 'Export PDF'}</button>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
    </nav>
    <main>
      {#if view === 'research'}
        <ResearchView {report} />
      {:else}
      <div>
        <h1>{report.name}</h1>
        <p class="mute">{report.one_liner}</p>
        <p class="mute small">{report.date} · {report.mode}</p>
      </div>
      <p class="card small mute">{DISCLAIMER}</p>

      <section id="recommendation" class="card stack">
        <div class="row start"><span class="chip {tone(report.decision.verdict)}">{report.decision.verdict}</span><span class="mute small">{report.decision.basis}</span></div>
        {#each report.summary as p, i (i)}<p>{p}</p>{/each}
        {#if report.decision.dissent}<h2>Where views differ</h2><p>{report.decision.dissent}</p>{/if}
      </section>

      {#if report.checks.figures.length || report.checks.sources.length}
        <details class="card flagged">
          <summary>{checkCount} {checkCount === 1 ? 'item' : 'items'} to check before relying on {checkCount === 1 ? 'it' : 'them'}</summary>
          <p class="small mute">Figures that are in neither your pitch nor the research, and citations with no matching source. Treat them as unverified.</p>
          <ul class="small">{#each [...report.checks.figures, ...report.checks.sources] as item, i (i)}<li>{item}</li>{/each}</ul>
        </details>
      {/if}

      <section id="advisors" class="advisors">
        {#each everyone as a (a.name)}
          <div class="card stack" class:wide={open[a.name]}>
            <div><strong>{a.name}</strong> <span class="small mute">simulated{isGuest(a.name) ? ' · brought in later, not in the recommendation' : ''}</span></div>
            <div class="row"><span><span class="score">{a.overall.toFixed(1)}</span> <span class="mute small">/ 10</span></span><span class="chip {tone(a.verdict)}">{a.verdict}</span></div>
            <p class="small mute">Confidence: {a.confidence}{#if a.overall !== a.overall_before || a.verdict !== a.verdict_before} · first assessment {a.overall_before.toFixed(1)}, {a.verdict_before}{/if}</p>
            <p>{a.assessment}</p>
            <button class="link accent" aria-expanded={!!open[a.name]} onclick={() => (open[a.name] = !open[a.name])}>{open[a.name] ? 'Show less' : 'Show full case'}</button>
            {#if open[a.name]}
              {#each [['Works in your favour', a.likes], ['Worries', a.worries], ['Deal-breakers', a.deal_breakers], ['Changes to make', a.changes], ['What would change the verdict', a.would_change_verdict]] as [string, string[]][] as [heading, items] (heading)}
                {#if items.length}
                  <h3>{heading}</h3>
                  <ul>{#each items as item, i (i)}<li><Cited text={item} who={a.name} cited={report.cited} /></li>{/each}</ul>
                {/if}
              {/each}
              <h3>First step to test</h3>
              <p><Cited text={a.first_step} who={a.name} cited={report.cited} /></p>
              {#if a.track_record?.length}
                <h3>Relevant track record</h3>
                <ul>{#each a.track_record as t, i (i)}<li>{t.text} <ExtLink url={t.url} label={t.source} /></li>{/each}</ul>
              {/if}
              <h3>Why these scores</h3>
              <ul>
                {#each CATS as [key, label] (key)}
                  <li><strong>{label}:</strong> <Cited text={a.scores[key].why} who={a.name} cited={report.cited} />
                    {#if a.scores[key].changed_because}<div class="small mute">Revised from {a.scores[key].before} to {a.scores[key].reviewed}: <Cited text={a.scores[key].changed_because!} who={a.name} cited={report.cited} /></div>{/if}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/each}
      </section>

      <section id="scores" class="card scroll">
        <h2>Scores side by side</h2>
        <table>
          <thead><tr><th scope="col">Area (weight)</th>{#each everyone as a (a.name)}<th scope="col" class="num">{a.name}</th>{/each}</tr></thead>
          <tbody>
            {#each CATS as [key, label] (key)}
              <tr><th scope="row">{label}</th>
                {#each everyone as a (a.name)}
                  <td class="num">{a.scores[key].score}{#if a.scores[key].before !== a.scores[key].score}<span class="small mute"> (was {a.scores[key].before})</span>{/if}<span class="small mute"> · {a.weights[key]}%</span></td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </section>

      <section id="next" class="card">
        <h2>Next steps</h2>
        <ol>{#each report.action_plan as step, i (i)}<li>{step}</li>{/each}</ol>
        {#if report.assumptions?.length}
          <h3>Assumptions this rests on</h3>
          <ul class="small mute">{#each report.assumptions as item, i (i)}<li>{item}</li>{/each}</ul>
        {/if}
      </section>

      {#if report.challenge?.case}
        {@const x = report.challenge}
        <section id="challenge" class="card stack">
          <h2>The case against the consensus</h2>
          <p class="small mute">{x.advisor} (simulated), asked to argue the other side. It does not change the recommendation. Own belief in the case: {x.conviction}.</p>
          <p><Cited text={x.case} who={x.advisor} cited={report.cited} /></p>
          <ul>{#each x.points as point, i (i)}<li><Cited text={point} who={x.advisor} cited={report.cited} /></li>{/each}</ul>
          <h3>What would prove it right</h3>
          <p><Cited text={x.would_prove_it} who={x.advisor} cited={report.cited} /></p>
        </section>
      {/if}

      <section id="cross" class="group">
        <h2>How the advisors see each other's points</h2>
        {#each report.cross_review as c, i (i)}
          <div class="card stack">
            <h3>{c.topic}</h3>
            <p><strong>{c.raised_by} raised:</strong> {c.point}</p>
            {#each c.responses as r, j (j)}
              <p><span class="chip {tone(r.stance)}">{r.stance}</span> <strong>{r.advisor}:</strong> <Cited text={r.comment} who={r.advisor} cited={report.cited} /></p>
            {:else}
              <p class="small mute">Raised by more than one advisor, with no one else to respond.</p>
            {/each}
            {#if c.takeaway}<p class="take"><strong>For you:</strong> {c.takeaway}</p>{/if}
          </div>
        {/each}
      </section>

      <section id="solutions" class="group">
        <h2>Concerns and suggested fixes</h2>
        {#each everyone.filter((a) => a.solutions?.length) as a (a.name)}
          <details class="card">
            <summary><strong>{a.name}</strong> <span class="small mute">{a.solutions!.length} fixes</span></summary>
            {#each a.solutions! as s, i (i)}
              <div class="fix">
                <strong>{s.concern}</strong>
                <div><Cited text={s.solution} who={a.name} cited={report.cited} />
                  <div class="small mute">Based on: <Cited text={s.based_on} who={a.name} cited={report.cited} /></div></div>
              </div>
            {/each}
          </details>
        {/each}
      </section>

      {#if report.followups?.length}
        <section id="followups" class="group">
          <h2>Follow-ups</h2>
          {#each report.followups as u (u.number)}
            <div class="card stack">
              <h3>Follow-up {u.number} · {u.date}</h3>
              <p class="lines"><strong>You asked:</strong> {u.asked}</p>
              {#if u.findings?.length}<button class="link accent" onclick={() => show('research')}>{u.findings.length} research findings in the research report</button>{/if}
              {#each u.responses as r, i (i)}
                <p class="lines"><strong>{r.advisor}:</strong> <Cited text={r.answer} who={r.advisor} cited={report.cited} /></p>
                {#if r.verdict_to !== r.verdict_from}<p class="small">Verdict: {r.verdict_from} → {r.verdict_to}</p>{/if}
                {#each r.revisions ?? [] as v, j (j)}<p class="small mute">{v.category} {v.from} → {v.to}: <Cited text={v.why} who={r.advisor} cited={report.cited} /></p>{/each}
                {#each r.solutions ?? [] as s, j (j)}<p class="small"><Cited text={s} who={r.advisor} cited={report.cited} /></p>{/each}
                {#if r.still_open?.length}<p class="small mute">Still open: {r.still_open.join('; ')}</p>{/if}
              {/each}
              {#if u.takeaways?.length}<ol>{#each u.takeaways as t, i (i)}<li>{t}</li>{/each}</ol>{/if}
            </div>
          {/each}
        </section>
      {/if}

      <Questions {run} {bench} />
      {#if run.round}<RoundStatus round={run.round} />{/if}
      {/if}
      <Composer {run} {bench} {usage} />
    </main>
  </div>
{/if}

<style>
  .layout { display: flex; flex-wrap: wrap; gap: 32px; justify-content: center; padding: 32px 24px; }
  nav { flex: 0 0 180px; display: flex; flex-direction: column; gap: 2px; align-self: flex-start; position: sticky; top: 16px; }
  nav .primary { margin-top: 16px; }
  .tabs { display: flex; gap: 4px; margin-bottom: 10px; }
  .tabs button { flex: 1; font-size: 13px; padding: 6px 8px; }
  .tabs button[aria-pressed='true'] { background: var(--accent-bg); border-color: var(--accent); color: var(--accent); font-weight: 600; }
  main { flex: 999 1 560px; max-width: 880px; min-width: 0; display: flex; flex-direction: column; gap: 20px; overflow-wrap: anywhere; }
  @media (max-width: 800px) { nav { position: static; flex: 1 1 100%; flex-direction: row; flex-wrap: wrap; } nav .primary { margin: 0; } }
  .link { background: none; border: 0; text-align: left; padding: 6px 10px; color: var(--mute); }
  .link:hover { color: var(--ink); }
  .link.accent { color: var(--accent); padding: 0; align-self: flex-start; font-weight: 600; font-size: 13px; }
  .stack { display: flex; flex-direction: column; gap: 10px; }
  .group { display: flex; flex-direction: column; gap: 12px; }
  .start { justify-content: flex-start; }
  .advisors { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
  .advisors > div { flex: 1 1 220px; min-width: 0; }
  .advisors > div.wide { flex-basis: 100%; }
  .score { font-size: 34px; font-weight: 700; }
  h3 { margin: 4px 0 0; font-size: 14px; }
  ul, ol { margin: 6px 0; padding-left: 20px; }
  li { margin-bottom: 4px; }
  summary { cursor: pointer; }
  .flagged summary { color: var(--amber); font-weight: 600; }
  .scroll { overflow-x: auto; overflow-wrap: normal; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 8px; }
  th, td { text-align: left; vertical-align: top; padding: 8px 10px 8px 0; border-bottom: 1px solid var(--line); }
  thead th { font-size: 12px; color: var(--mute); }
  tbody th { font-weight: 500; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .lines { white-space: pre-line; }
  .take { background: var(--bg); border-radius: 8px; padding: 8px 12px; }
  .fix { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 14px; padding: 12px 0; border-top: 1px solid var(--line); margin-top: 10px; }
  @media (max-width: 600px) { .fix { grid-template-columns: minmax(0, 1fr); gap: 4px; } }
</style>
