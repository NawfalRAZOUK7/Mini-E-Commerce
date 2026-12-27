<script setup lang="ts">
/** #88: the products a customer keeps aside, the last added first. */
import { computed, onMounted, ref } from 'vue'

import { fetchFavorites } from '@/api/favorites'
import { ApiError } from '@/api/http'
import type { Product } from '@/api/types'
import ProductCard from '@/components/ProductCard.vue'
import { UiButton } from '@/components/ui'
import { useFavoritesStore } from '@/stores/favorites'

const favorites = useFavoritesStore()
const products = ref<Product[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    products.value = await fetchFavorites()
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Tes favoris n’ont pas pu être chargés.'
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  void load()
  void favorites.ensureLoaded()
})

/** A heart taken off on this page takes the product off the list. */
const shown = computed(() => products.value.filter((p) => favorites.isFavorite(p.id)))
</script>

<template>
  <section class="page">
    <h1 class="title">Mes <span class="serif">favoris</span></h1>

    <p v-if="loading" role="status" class="state">Chargement de tes favoris…</p>
    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton variant="secondary" @click="load">Réessayer</UiButton>
    </div>
    <div v-else-if="shown.length === 0" class="state">
      <p>Aucun favori pour l’instant : touche le cœur d’un produit pour le garder ici.</p>
      <RouterLink :to="{ name: 'catalog' }" class="link">Voir le catalogue</RouterLink>
    </div>
    <ul v-else class="grid">
      <li v-for="product in shown" :key="product.id"><ProductCard :product="product" /></li>
    </ul>
  </section>
</template>

<style scoped>
.page {
  display: grid;
  gap: var(--space-5);
  padding: var(--space-6) 0 var(--space-7);
}

.title {
  margin: 0;
  font-size: clamp(2.5rem, 6vw, 3.75rem);
  line-height: 1;
  letter-spacing: -0.035em;
}

.serif {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 500;
  color: var(--color-primary);
}

.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

.grid > li {
  display: flex;
}

.grid > li > * {
  flex: 1;
}

.state {
  margin: 0;
  padding: var(--space-6) var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
}

.state--error {
  color: var(--color-danger);
}

.link {
  color: var(--color-primary);
  font-weight: 600;
}
</style>
