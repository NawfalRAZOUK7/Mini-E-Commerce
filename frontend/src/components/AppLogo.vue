<script setup lang="ts">
/** Shopping bag with a star: the shop of the student associations. Colours follow the theme. */
withDefaults(defineProps<{ size?: number }>(), { size: 40 })
</script>

<template>
  <svg
    class="logo"
    :width="size"
    :height="size"
    viewBox="0 0 64 64"
    aria-hidden="true"
    focusable="false"
  >
    <rect width="64" height="64" rx="14" class="logo__tile" />
    <path
      d="M22 24v-3a10 10 0 0 1 20 0v3"
      fill="none"
      class="logo__handle"
      stroke-width="4"
      stroke-linecap="round"
    />
    <path d="M15 24h34l-3 26a4 4 0 0 1-4 3.5H22a4 4 0 0 1-4-3.5z" class="logo__bag" />
    <path
      d="M32 31.5l2.3 4.7 5.2.8-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z"
      class="logo__star"
    />
  </svg>
</template>

<style scoped>
.logo {
  flex-shrink: 0;
}

.logo__tile {
  fill: var(--color-primary);
}

.logo__handle {
  stroke: var(--color-on-primary);
}

.logo__bag {
  fill: var(--color-on-primary);
}

.logo__star {
  fill: var(--color-accent);
}
</style>
