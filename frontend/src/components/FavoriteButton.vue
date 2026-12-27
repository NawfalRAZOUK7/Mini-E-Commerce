<script setup lang="ts">
/** #88: the heart of a product, for a customer. Nothing for the visitors and the staff. */
import { onMounted, ref } from 'vue'

import { useFavoritesStore } from '@/stores/favorites'

const props = defineProps<{ productId: number; name: string }>()

const favorites = useFavoritesStore()
const failed = ref(false)

onMounted(() => void favorites.ensureLoaded())

async function toggle(): Promise<void> {
  failed.value = false
  try {
    await favorites.toggleFavorite(props.productId)
  } catch {
    failed.value = true
  }
}
</script>

<template>
  <button
    v-if="favorites.isCustomer"
    type="button"
    class="fav"
    :class="{ 'fav--on': favorites.isFavorite(productId) }"
    :aria-pressed="favorites.isFavorite(productId)"
    :aria-label="`${favorites.isFavorite(productId) ? 'Retirer' : 'Ajouter'} « ${name} » ${favorites.isFavorite(productId) ? 'des' : 'aux'} favoris`"
    :title="failed ? 'Le favori n’a pas pu être enregistré' : undefined"
    @click.prevent.stop="toggle"
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2 0 3.4 1.1 5.1 3 1.7-1.9 3.1-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
      />
    </svg>
  </button>
</template>

<style scoped>
.fav {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}

.fav svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}

.fav--on {
  color: var(--color-danger);
}

.fav--on svg {
  fill: currentColor;
}

.fav:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
