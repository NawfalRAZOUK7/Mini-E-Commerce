<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ApiError } from '@/api/http'
import { fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import ProductCard from '@/components/ProductCard.vue'

const products = ref<Product[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    products.value = await fetchProducts()
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger le catalogue.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section>
    <header class="intro">
      <h1>Catalogue</h1>
      <p class="intro__text">Les produits proposés par les associations de l’université.</p>
    </header>

    <p v-if="loading" role="status" class="state">Chargement des produits…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">Réessayer</button>
    </div>

    <p v-else-if="products.length === 0" class="state">
      Aucun produit pour le moment. Revenez bientôt !
    </p>

    <ul v-else class="grid">
      <li v-for="product in products" :key="product.id">
        <ProductCard :product="product" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.intro {
  margin-bottom: var(--space-5);
}

.intro__text {
  margin: 0;
  color: var(--color-muted);
}

.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--space-4);
}

.grid > li {
  display: flex;
}

.grid > li > * {
  flex: 1;
}

.state {
  padding: var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius);
}

.state--error {
  color: var(--color-danger);
}

.state--error p {
  margin-top: 0;
}
</style>
