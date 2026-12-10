<script setup lang="ts">
import { computed } from 'vue'

import type { Product } from '@/api/types'
import { formatPrice } from '@/utils/format'

const props = defineProps<{ product: Product }>()

/** Below this stock, the card warns that few items are left. */
const LOW_STOCK = 5

const stockLabel = computed(() => {
  const { stock } = props.product
  if (stock === 0) return 'Rupture de stock'
  if (stock <= LOW_STOCK) return `Plus que ${stock} en stock`
  return null
})
</script>

<template>
  <article class="card" :class="{ 'card--soldout': product.stock === 0 }">
    <RouterLink :to="{ name: 'product', params: { id: product.id } }" class="card__link">
      <div class="card__image">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" loading="lazy" />
        <span v-else class="card__placeholder" aria-hidden="true">{{
          product.name.charAt(0)
        }}</span>
      </div>

      <div class="card__body">
        <h2 class="card__name">{{ product.name }}</h2>
        <p v-if="product.description" class="card__description">{{ product.description }}</p>
        <div class="card__footer">
          <span class="card__price">{{ formatPrice(product.price) }}</span>
          <span v-if="stockLabel" class="card__stock">{{ stockLabel }}</span>
        </div>
      </div>
    </RouterLink>
  </article>
</template>

<style scoped>
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgb(0 0 0 / 10%);
}

.card__link {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: inherit;
  text-decoration: none;
}

.card__image {
  aspect-ratio: 4 / 3;
  background: var(--color-background);
  display: grid;
  place-items: center;
}

.card__image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card__placeholder {
  font-size: 3rem;
  font-weight: 700;
  color: var(--color-primary);
  opacity: 0.35;
}

.card__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: var(--space-3) var(--space-4) var(--space-4);
}

.card__name {
  font-size: 1.05rem;
  margin-bottom: var(--space-1);
}

.card__description {
  margin: 0 0 var(--space-3);
  color: var(--color-muted);
  font-size: 0.9rem;
}

.card__footer {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.card__price {
  font-weight: 700;
  font-size: 1.1rem;
}

.card__stock {
  font-size: 0.8rem;
  color: var(--color-accent);
  font-weight: 600;
}

.card--soldout .card__stock {
  color: var(--color-danger);
}

.card--soldout .card__image {
  opacity: 0.5;
}
</style>
