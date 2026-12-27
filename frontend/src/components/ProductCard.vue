<script setup lang="ts">
import { computed } from 'vue'

import type { Product } from '@/api/types'
import FavoriteButton from '@/components/FavoriteButton.vue'
import ProductArt from '@/components/ProductArt.vue'
import { UiBadge } from '@/components/ui'
import { formatEventShort } from '@/utils/event'
import { formatPrice } from '@/utils/format'
import { ART_TINTS, productArtKind } from '@/utils/productArt'

const props = defineProps<{ product: Product }>()

/** Below this stock, the card warns that few items are left. */
const LOW_STOCK = 5

const kind = computed(() => productArtKind(props.product.name))
const soldOut = computed(() => props.product.stock === 0)
const lowStock = computed(() => !soldOut.value && props.product.stock <= LOW_STOCK)
</script>

<template>
  <article class="card" :class="{ 'card--soldout': soldOut }">
    <RouterLink :to="{ name: 'product', params: { id: product.id } }" class="card__link">
      <div class="card__media" :style="{ background: ART_TINTS[kind] }">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" loading="lazy" />
        <div v-else class="card__art"><ProductArt :kind="kind" /></div>

        <UiBadge tone="ink" class="card__asso">{{ product.association.name }}</UiBadge>
        <UiBadge v-if="soldOut" tone="danger" class="card__stock">{{
          product.event ? 'Complet' : 'Épuisé'
        }}</UiBadge>
        <UiBadge v-else-if="lowStock" tone="warning" class="card__stock">
          Plus que {{ product.stock }}
        </UiBadge>
      </div>

      <div class="card__body">
        <h2 class="card__name">{{ product.name }}</h2>
        <!-- #123: the date and place of the event of a ticket -->
        <p v-if="product.event" class="card__event">
          Billet · {{ formatEventShort(product.event.startsAt) }} · {{ product.event.place }}
        </p>
        <div class="card__footer">
          <span class="card__price">{{ formatPrice(product.price) }}</span>
          <span class="card__cta" aria-hidden="true">{{
            soldOut ? 'Indisponible' : 'Voir →'
          }}</span>
        </div>
      </div>
    </RouterLink>
    <!-- #88: outside the link, a button cannot be inside an <a> -->
    <FavoriteButton :product-id="product.id" :name="product.name" class="card__fav" />
  </article>
</template>

<style scoped>
.card {
  position: relative;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  transition:
    transform 0.3s ease,
    box-shadow 0.3s ease;
}

.card:hover,
.card:focus-within {
  transform: translateY(-5px);
  box-shadow: 0 16px 36px rgb(11 16 32 / 14%);
}

.card__link {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: inherit;
  text-decoration: none;
}

.card__media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
}

.card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Absolute box: a tall drawing (bottle) cannot stretch the card */
.card__art {
  position: absolute;
  inset: 20% 24% 16%;
}

.card--soldout .card__art,
.card--soldout .card__media img {
  opacity: 0.45;
}

.card__asso,
.card__stock {
  position: absolute;
  left: 14px;
}

.card__asso {
  top: 14px;
}

/* The top right corner is the heart's (#88) */
.card__stock {
  bottom: 14px;
}

.card__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: var(--space-4) var(--space-4) var(--space-5);
}

.card__name {
  margin: 0;
  font-family: var(--font-sans);
  font-size: var(--text-base);
  font-weight: 600;
  letter-spacing: 0;
}

.card__footer {
  margin-top: auto;
  padding-top: var(--space-2);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.card__price {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: var(--text-lg);
}

.card__cta {
  font-size: var(--text-sm);
  color: var(--color-muted);
}

@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }

  .card:hover,
  .card:focus-within {
    transform: none;
  }
}

.card__event {
  margin: -4px 0 8px;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.card__fav {
  position: absolute;
  top: 12px;
  right: 12px;
}
</style>
