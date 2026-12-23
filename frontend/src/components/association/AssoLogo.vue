<script setup lang="ts">
/** Square logo of an association: its initials, lime on ink. */
withDefaults(defineProps<{ initials: string; size?: 'sm' | 'lg' }>(), { size: 'sm' })
</script>

<template>
  <span class="logo" :class="`logo--${size}`" aria-hidden="true">{{ initials }}</span>
</template>

<style scoped>
.logo {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: var(--color-ink);
  color: var(--color-lime);
  font-family: var(--font-heading);
  font-weight: 700;
  /* Visible edge in dark mode, where the ink square meets a dark background */
  box-shadow: inset 0 0 0 1px var(--color-border);
}

.logo--sm {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  font-size: 15px;
}

.logo--lg {
  width: 96px;
  height: 96px;
  border-radius: 26px;
  font-size: 30px;
}
</style>
