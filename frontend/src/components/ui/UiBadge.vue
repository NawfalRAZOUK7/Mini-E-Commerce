<script setup lang="ts">
/** Small label: an order status, a stock warning, the name of an association. */
withDefaults(
  defineProps<{
    tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'lime' | 'ink'
  }>(),
  { tone: 'neutral' },
)
</script>

<template>
  <span class="ui-badge" :class="`ui-badge--${tone}`"><slot /></span>
</template>

<style scoped>
.ui-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.6rem;
  border-radius: var(--radius-pill);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
}

.ui-badge--neutral {
  background: var(--color-surface-muted);
  color: var(--color-muted);
}

.ui-badge--brand {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.ui-badge--success {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.ui-badge--warning {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.ui-badge--danger {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.ui-badge--lime {
  background: var(--color-lime);
  color: var(--color-ink);
}

.ui-badge--ink {
  background: var(--color-ink);
  color: #ffffff;
}
</style>
