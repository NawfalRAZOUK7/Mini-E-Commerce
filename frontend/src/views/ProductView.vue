<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { ApiError } from '@/api/http'
import { fetchProduct } from '@/api/products'
import type { Product } from '@/api/types'
import { formatPrice } from '@/utils/format'

const props = defineProps<{ id: number }>()

/** Below this stock, the page warns that few items are left. */
const LOW_STOCK = 5

const product = ref<Product | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const notFound = ref(false)

const stockLabel = computed(() => {
  const stock = product.value?.stock ?? 0
  if (stock === 0) return 'Rupture de stock'
  if (stock <= LOW_STOCK) return `Plus que ${stock} en stock`
  return 'En stock'
})

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  notFound.value = false
  product.value = null
  try {
    product.value = await fetchProduct(props.id)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound.value = true
    } else {
      error.value =
        e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger ce produit.'
    }
  } finally {
    loading.value = false
  }
}

onMounted(load)
// Same component reused for another product: load the new one
watch(() => props.id, load)
</script>

<template>
  <section>
    <RouterLink :to="{ name: 'catalog' }" class="back">← Retour au catalogue</RouterLink>

    <p v-if="loading" role="status" class="state">Chargement du produit…</p>

    <div v-else-if="notFound" role="alert" class="state">
      <h1>Produit introuvable</h1>
      <p>Ce produit n’existe plus ou n’est plus proposé à la vente.</p>
    </div>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">Réessayer</button>
    </div>

    <article v-else-if="product" class="detail">
      <div class="detail__image">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
        <span v-else class="detail__placeholder" aria-hidden="true">{{
          product.name.charAt(0)
        }}</span>
      </div>

      <div class="detail__body">
        <h1>{{ product.name }}</h1>
        <p v-if="product.description" class="detail__description">{{ product.description }}</p>
        <p class="detail__price">{{ formatPrice(product.price) }}</p>
        <p class="detail__stock" :class="{ 'detail__stock--out': product.stock === 0 }">
          {{ stockLabel }}
        </p>
        <!-- The "Add to cart" button comes with the cart (#15) -->
      </div>
    </article>
  </section>
</template>

<style scoped>
.back {
  display: inline-block;
  margin-bottom: var(--space-4);
  text-decoration: none;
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

.detail {
  display: grid;
  gap: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: var(--space-5);
}

@media (min-width: 768px) {
  .detail {
    grid-template-columns: 1fr 1fr;
  }
}

.detail__image {
  aspect-ratio: 4 / 3;
  background: var(--color-background);
  border-radius: var(--radius);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.detail__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail__placeholder {
  font-size: 5rem;
  font-weight: 700;
  color: var(--color-primary);
  opacity: 0.35;
}

.detail__description {
  color: var(--color-muted);
}

.detail__price {
  font-size: 1.75rem;
  font-weight: 700;
  margin: var(--space-3) 0;
}

.detail__stock {
  font-weight: 600;
  color: var(--color-success);
}

.detail__stock--out {
  color: var(--color-danger);
}
</style>
