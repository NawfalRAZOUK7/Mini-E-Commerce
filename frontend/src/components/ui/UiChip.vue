<script setup lang="ts">
/** Toggle pill for filters (associations, order tabs). Exposes its state with aria-pressed. */
const selected = defineModel<boolean>('selected', { default: false })
</script>

<template>
  <button
    type="button"
    class="ui-chip"
    :class="{ 'ui-chip--selected': selected }"
    :aria-pressed="selected"
    @click="selected = !selected"
  >
    <slot />
  </button>
</template>

<style scoped>
.ui-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0.45rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.ui-chip:hover {
  border-color: var(--color-primary);
}

.ui-chip--selected {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-background);
}
</style>
