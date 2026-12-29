<script lang="ts">
  import { citeParts, isLink, type Report } from '../shared/report';

  // An advisor's text, with [S004, judgment] tags turned into source links and small labels.
  let { text, who, cited }: { text: string; who: string; cited: Report['cited'] } = $props();
  const parts = $derived(citeParts(text));
  const found = $derived(cited[who] ?? {});
</script>

{#each parts as part, i (i)}{#if i % 2 === 0}{part}{:else}<span class="cite">{#each part.split(/\s*,\s*/) as tag, j (j)}{#if j}, {/if}{#if isLink(found[tag]?.url)}<a href={found[tag].url} title={found[tag].title} target="_blank" rel="noopener noreferrer">{tag}</a>{:else}<span title={found[tag]?.title}>{tag === 'judgment' ? 'own judgment' : tag}</span>{/if}{/each}</span>{/if}{/each}

<style>
  .cite { font-size: 11px; color: var(--mute); margin-left: 2px; white-space: nowrap; }
</style>
