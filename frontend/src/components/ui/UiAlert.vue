<script setup lang="ts">
/**
 * Message box. Errors use role="alert" (read at once by screen readers),
 * the other tones role="status". `dismissible` shows a close button that emits `close`.
 */
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    tone?: 'info' | 'success' | 'warning' | 'danger'
    title?: string
    dismissible?: boolean
  }>(),
  { tone: 'info' },
)

defineEmits<{ close: [] }>()

const role = computed(() => (props.tone === 'danger' ? 'alert' : 'status'))
</script>

<template>
  <div class="ui-alert" :class="`ui-alert--${tone}`" :role="role">
    <div class="ui-alert__content">
      <p v-if="title" class="ui-alert__title">{{ title }}</p>
      <div class="ui-alert__body"><slot /></div>
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="ui-alert__close"
      aria-label="Fermer le message"
      @click="$emit('close')"
    >
      ×
    </button>
  </div>
</template>

<style scoped>
.ui-alert {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius);
  font-size: var(--text-sm);
}

.ui-alert__content {
  flex: 1;
}

.ui-alert__title {
  margin: 0 0 0.15rem;
  font-weight: 700;
}

.ui-alert__body :deep(p) {
  margin: 0;
}

.ui-alert--info {
  background: var(--color-primary-soft);
  color: var(--color-text);
}

.ui-alert--success {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.ui-alert--warning {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

.ui-alert--danger {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.ui-alert__close {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
  padding: 0 0.25rem;
}
</style>
