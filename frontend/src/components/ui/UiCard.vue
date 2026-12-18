<script setup lang="ts">
/** Surface with a border and rounded corners. `interactive` lifts it on hover (for clickable cards). */
withDefaults(
  defineProps<{
    as?: string
    padding?: 'none' | 'sm' | 'md' | 'lg'
    interactive?: boolean
  }>(),
  { as: 'div', padding: 'md' },
)
</script>

<template>
  <component
    :is="as"
    class="ui-card"
    :class="[`ui-card--pad-${padding}`, { 'ui-card--interactive': interactive }]"
  >
    <slot />
  </component>
</template>

<style scoped>
.ui-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.ui-card--pad-none {
  padding: 0;
}

.ui-card--pad-sm {
  padding: var(--space-3);
}

.ui-card--pad-md {
  padding: var(--space-5);
}

.ui-card--pad-lg {
  padding: var(--space-6);
}

.ui-card--interactive {
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.ui-card--interactive:hover,
.ui-card--interactive:focus-within {
  transform: translateY(-3px);
  border-color: var(--color-primary);
  box-shadow: var(--shadow-lg);
}

@media (prefers-reduced-motion: reduce) {
  .ui-card--interactive {
    transition: none;
  }

  .ui-card--interactive:hover,
  .ui-card--interactive:focus-within {
    transform: none;
  }
}
</style>
