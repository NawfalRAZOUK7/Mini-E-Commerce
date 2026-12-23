<script setup lang="ts">
import { computed } from 'vue'

/** Tilted band where the associations of the campus scroll by; each links to its page (#121). */
const props = defineProps<{
  associations: ReadonlyArray<{ initials: string; name: string; slug?: string }>
}>()

// The list is shown twice so the loop has no gap; it follows the props (the API answers later)
const loop = computed(() => [...props.associations, ...props.associations])
</script>

<template>
  <section class="marquee" aria-label="Associations du campus">
    <ul class="marquee__track">
      <li
        v-for="(asso, index) in loop"
        :key="`${asso.name}-${index}`"
        class="marquee__item"
        :aria-hidden="index >= associations.length || undefined"
      >
        <RouterLink
          v-if="asso.slug"
          :to="{ name: 'association', params: { slug: asso.slug } }"
          class="marquee__link"
          :tabindex="index >= associations.length ? -1 : undefined"
        >
          <span class="marquee__logo" aria-hidden="true">{{ asso.initials }}</span>
          {{ asso.name }}
        </RouterLink>
        <template v-else>
          <span class="marquee__logo" aria-hidden="true">{{ asso.initials }}</span>
          {{ asso.name }}
        </template>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.marquee {
  overflow: hidden;
  margin-inline: -20px;
  padding-block: 22px;
  background: var(--color-lime);
  color: var(--color-ink);
  transform: rotate(-1.5deg);
}

.marquee__track {
  display: flex;
  gap: 56px;
  width: max-content;
  margin: 0;
  padding: 0;
  list-style: none;
  animation: marquee 28s linear infinite;
}

.marquee:hover .marquee__track {
  animation-play-state: paused;
}

.marquee__item {
  display: flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.4rem;
}

.marquee__link {
  display: flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  text-decoration: none;
}

.marquee__link:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.marquee__link:focus-visible {
  outline: 2px solid var(--color-ink);
  outline-offset: 4px;
  border-radius: 12px;
}

.marquee__logo {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--color-ink);
  color: var(--color-lime);
  font-size: 0.85rem;
}

@keyframes marquee {
  to {
    transform: translateX(-50%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .marquee__track {
    animation: none;
    flex-wrap: wrap;
    width: auto;
    justify-content: center;
  }
}
</style>
