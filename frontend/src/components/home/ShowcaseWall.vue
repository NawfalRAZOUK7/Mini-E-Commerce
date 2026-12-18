<script setup lang="ts">
/**
 * "Les incontournables": a dark section pinned while the visitor scrolls, with a tilted wall
 * of products whose columns slide in opposite directions. The wall is decorative (the real
 * links are in the catalog), so it is hidden from screen readers.
 */
import { computed } from 'vue'

import type { Product } from '@/api/types'
import ProductArt from '@/components/ProductArt.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { formatPrice } from '@/utils/format'
import { ART_TINTS, productArtKind } from '@/utils/productArt'

const props = defineProps<{ products: Product[] }>()

const CARDS_PER_COLUMN = 6

/** Three columns of cards, repeating the products so the wall is always full. */
const columns = computed(() => {
  const source = props.products.length > 0 ? props.products : []
  if (source.length === 0) return []
  return [0, 1, 2].map((column) =>
    Array.from({ length: CARDS_PER_COLUMN }, (_, row) => {
      const product = source[(column * CARDS_PER_COLUMN + row * 2 + column) % source.length]!
      const kind = productArtKind(product.name)
      return { key: `${column}-${row}`, product, kind, tint: ART_TINTS[kind] }
    }),
  )
})

const stats = computed(() => [
  { value: String(props.products.length), label: 'produits au catalogue' },
  { value: '1', label: 'panier pour toutes les assos' },
  { value: '0 €', label: 'débité : paiement simulé' },
])
</script>

<template>
  <section class="wall" aria-labelledby="wall-title">
    <div class="wall__stage">
      <div v-if="columns.length" class="wall__grid" aria-hidden="true">
        <div
          v-for="(column, index) in columns"
          :key="index"
          class="wall__column"
          :class="index === 1 ? 'wall__column--down' : 'wall__column--up'"
        >
          <div v-for="card in column" :key="card.key" class="tile">
            <div class="tile__art" :style="{ background: card.tint }">
              <ProductArt :kind="card.kind" />
            </div>
            <div class="tile__body">
              <span class="tile__name">{{ card.product.name }}</span>
              <span class="tile__price">{{ formatPrice(card.product.price) }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="wall__fade" aria-hidden="true" />

      <div class="container wall__content">
        <p class="wall__tag">La vitrine du campus</p>
        <h2 id="wall-title" class="wall__title">
          Les <em class="serif wall__serif">incontournables</em>
        </h2>
        <p class="wall__lead">
          Les produits que tout le monde s’arrache : sweats du BDE, places de gala, goodies. Mis à
          jour par les associations.
        </p>
        <UiButton :to="{ name: 'catalog' }" variant="lime" size="lg">Tout le catalogue →</UiButton>

        <dl class="stats">
          <div v-for="stat in stats" :key="stat.label" class="stats__item">
            <dt class="stats__label">{{ stat.label }}</dt>
            <dd class="stats__value">{{ stat.value }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
.wall {
  position: relative;
  height: 1700px;
  margin-top: 72px;
  background: #0b1020;
  color: #eef1fa;
  view-timeline-name: --wall;
}

.wall__stage {
  position: sticky;
  top: var(--header-height);
  height: min(820px, calc(100vh - var(--header-height)));
  min-height: 560px;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.wall__grid {
  position: absolute;
  top: -40px;
  right: -60px;
  width: 780px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  transform: perspective(1400px) rotateX(16deg) rotateZ(-9deg);
}

.wall__column {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tile {
  border-radius: 22px;
  overflow: hidden;
  background: #fff;
  color: #0b1020;
  box-shadow: 0 12px 30px rgb(0 0 0 / 30%);
}

.tile__art {
  height: 180px;
  display: grid;
  place-items: center;
  padding: 28px;
}

.tile__body {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 14px 16px;
  font-size: var(--text-sm);
}

.tile__name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile__price {
  font-family: var(--font-heading);
  font-weight: 700;
  white-space: nowrap;
}

.wall__fade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #0b1020 40%, rgb(11 16 32 / 0%) 72%);
  pointer-events: none;
}

.wall__content {
  position: relative;
}

.wall__content > * {
  max-width: 500px;
}

.wall__tag {
  display: inline-block;
  margin: 0 0 18px;
  padding: 6px 14px;
  border: 1px solid rgb(238 241 250 / 25%);
  border-radius: var(--radius-pill);
  font-size: var(--text-sm);
  color: var(--color-lime);
}

.wall__title {
  margin: 0;
  font-size: clamp(2.5rem, 5vw, 4rem);
  letter-spacing: -0.035em;
  line-height: 1;
}

.wall__serif {
  color: #8fa1ff;
}

.wall__lead {
  margin: 22px 0 32px;
  font-size: var(--text-lg);
  color: #a3acc6;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  margin: 48px 0 0;
}

.stats__item {
  display: flex;
  flex-direction: column-reverse;
  padding-top: 14px;
  border-top: 1px solid rgb(238 241 250 / 25%);
}

.stats__value {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 2.75rem;
  letter-spacing: -0.04em;
  line-height: 1;
  color: var(--color-lime);
}

.stats__label {
  margin-top: 6px;
  font-size: var(--text-sm);
  color: #a3acc6;
}

@keyframes column-up {
  to {
    transform: translateY(-700px);
  }
}

@keyframes column-down {
  from {
    transform: translateY(-700px);
  }
}

@keyframes untilt {
  to {
    transform: perspective(1400px) rotateX(4deg) rotateZ(-4deg) scale(1.08);
  }
}

@supports (animation-timeline: view()) {
  .wall__grid,
  .wall__column {
    animation-timeline: --wall;
    animation-range: contain 0% contain 100%;
    animation-fill-mode: both;
    animation-timing-function: linear;
  }

  .wall__grid {
    animation-name: untilt;
  }

  .wall__column--up {
    animation-name: column-up;
  }

  .wall__column--down {
    animation-name: column-down;
  }
}

/* Phones: no pinning, the wall becomes a faded background behind the text */
@media (max-width: 767px) {
  .wall {
    height: auto;
  }

  .wall__stage {
    position: relative;
    top: 0;
    height: auto;
    min-height: 0;
    padding-block: 96px;
  }

  .wall__grid {
    width: 520px;
    right: -220px;
    opacity: 0.35;
  }

  .wall__fade {
    background: linear-gradient(90deg, #0b1020 30%, rgb(11 16 32 / 40%));
  }

  .stats {
    gap: 12px;
  }

  .stats__value {
    font-size: 2rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .wall {
    height: auto;
  }

  .wall__stage {
    position: relative;
    top: 0;
    padding-block: 96px;
  }

  .wall__grid,
  .wall__column {
    animation: none;
  }
}
</style>
