<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchProducts } from '@/api/products'
import type { AssociationSummary, Product } from '@/api/types'
import ProductCard from '@/components/ProductCard.vue'
import { UiButton, UiChip } from '@/components/ui'

/** Placeholder cards shown while the catalog loads. */
const SKELETONS = 6

const route = useRoute()
const router = useRouter()

const products = ref<Product[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

/** Associations that sell at least one product, in alphabetical order. */
const associations = computed<AssociationSummary[]>(() => {
  const bySlug = new Map(products.value.map((p) => [p.association.slug, p.association]))
  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
})

/** The filter lives in the URL (?association=slug): it survives a reload and can be shared. */
const selected = computed(() => {
  const value = route.query.association
  return typeof value === 'string' ? value : null
})

const shown = computed(() =>
  selected.value
    ? products.value.filter((p) => p.association.slug === selected.value)
    : products.value,
)

function select(slug: string | null): void {
  void router.replace({ query: { ...route.query, association: slug ?? undefined } })
}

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
  <section class="catalog">
    <header class="intro">
      <h1 class="intro__title">Le <span class="serif">catalogue</span></h1>
      <p class="intro__text">
        Tous les produits des associations de l’université, au même endroit.
      </p>
    </header>

    <div v-if="loading" class="grid" aria-hidden="true">
      <div v-for="n in SKELETONS" :key="n" class="skeleton" />
    </div>
    <p v-if="loading" role="status" class="sr-only">Chargement des produits…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <p v-else-if="products.length === 0" class="state">
      Aucun produit pour le moment. Revenez bientôt !
    </p>

    <template v-else>
      <div
        v-if="associations.length > 1"
        class="filters"
        role="group"
        aria-label="Filtrer par association"
      >
        <UiChip :selected="selected === null" @update:selected="select(null)">Toutes</UiChip>
        <UiChip
          v-for="association in associations"
          :key="association.slug"
          :selected="selected === association.slug"
          @update:selected="select(association.slug)"
        >
          {{ association.name }}
        </UiChip>
      </div>

      <p class="count" aria-live="polite">
        {{ shown.length }} produit{{ shown.length > 1 ? 's' : '' }}
      </p>

      <p v-if="shown.length === 0" class="state">Aucun produit pour cette association.</p>

      <ul v-else class="grid">
        <li v-for="product in shown" :key="product.id">
          <ProductCard :product="product" />
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.catalog {
  padding: var(--space-6) 0 var(--space-7);
}

.intro {
  margin-bottom: var(--space-6);
}

.intro__title {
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

.intro__text {
  margin: var(--space-3) 0 0;
  max-width: 560px;
  font-size: var(--text-lg);
  line-height: 1.55;
  color: var(--color-muted);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.count {
  margin: var(--space-5) 0 var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-muted);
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

.skeleton {
  aspect-ratio: 4 / 4.2;
  border-radius: var(--radius-lg);
  background: linear-gradient(
    100deg,
    var(--color-surface-muted) 40%,
    var(--color-surface) 50%,
    var(--color-surface-muted) 60%
  );
  background-size: 300% 100%;
  animation: shimmer 1.4s linear infinite;
}

@keyframes shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: 0 0;
  }
}

.state {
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

.state--error p {
  margin-top: 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .skeleton {
    animation: none;
  }
}
</style>
