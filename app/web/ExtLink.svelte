<script lang="ts">
  import { isLink } from '../shared/report';

  let { url, label }: { url: string; label: string } = $props();
</script>

{#if isLink(url)}<a href={url} target="_blank" rel="noopener noreferrer">{label || url}</a>{:else}{label}{/if}
