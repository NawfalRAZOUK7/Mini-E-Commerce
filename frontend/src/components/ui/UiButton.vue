<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

/**
 * One button for the whole app. Renders a <RouterLink> with `to`, an <a> with `href`,
 * otherwise a <button>. While `loading`, it is disabled and announces it to screen readers.
 */
const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'accent' | 'lime' | 'ink' | 'danger'
    size?: 'sm' | 'md' | 'lg'
    type?: 'button' | 'submit' | 'reset'
    to?: RouteLocationRaw
    href?: string
    disabled?: boolean
    loading?: boolean
    block?: boolean
  }>(),
  { variant: 'primary', size: 'md', type: 'button' },
)

const tag = computed(() => (props.to ? 'RouterLink' : props.href ? 'a' : 'button'))
const inactive = computed(() => props.disabled || props.loading)
</script>

<template>
  <RouterLink
    v-if="tag === 'RouterLink' && to"
    :to="to"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--block': block }]"
  >
    <slot />
  </RouterLink>
  <a
    v-else-if="tag === 'a'"
    :href="href"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--block': block }]"
  >
    <slot />
  </a>
  <button
    v-else
    :type="type"
    class="ui-button"
    :class="[`ui-button--${variant}`, `ui-button--${size}`, { 'ui-button--block': block }]"
    :disabled="inactive"
    :aria-busy="loading || undefined"
  >
    <span v-if="loading" class="ui-button__spinner" aria-hidden="true" />
    <slot />
  </button>
</template>

<style scoped>
.ui-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  font: inherit;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease;
}

.ui-button:active:not(:disabled) {
  transform: translateY(1px);
}

.ui-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ui-button--sm {
  padding: 0.4rem 0.9rem;
  font-size: var(--text-sm);
}

.ui-button--md {
  padding: 0.65rem 1.25rem;
}

.ui-button--lg {
  padding: 0.85rem 1.6rem;
  font-size: var(--text-lg);
}

.ui-button--block {
  display: flex;
  width: 100%;
}

.ui-button--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.ui-button--primary:hover:not(:disabled) {
  background: var(--color-primary-dark);
}

.ui-button--secondary {
  background: var(--color-surface);
  border-color: var(--color-border);
  color: var(--color-text);
}

.ui-button--secondary:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.ui-button--ghost {
  background: transparent;
  color: var(--color-primary);
}

.ui-button--ghost:hover:not(:disabled) {
  background: var(--color-primary-soft);
}

.ui-button--accent {
  background: var(--color-accent);
  color: var(--color-ink);
}

.ui-button--lime {
  background: var(--color-lime);
  color: var(--color-ink);
}

.ui-button--ink {
  background: var(--color-ink);
  color: #ffffff;
}

.ui-button--ink:hover:not(:disabled),
.ui-button--accent:hover:not(:disabled),
.ui-button--lime:hover:not(:disabled) {
  filter: brightness(0.95);
}

.ui-button--danger {
  background: transparent;
  border-color: var(--color-danger);
  color: var(--color-danger);
}

.ui-button--danger:hover:not(:disabled) {
  background: var(--color-danger-soft);
}

.ui-button__spinner {
  width: 1em;
  height: 1em;
  border: 2px solid currentcolor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: ui-spin 0.7s linear infinite;
}

@keyframes ui-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ui-button,
  .ui-button__spinner {
    transition: none;
    animation-duration: 2s;
  }
}
</style>
