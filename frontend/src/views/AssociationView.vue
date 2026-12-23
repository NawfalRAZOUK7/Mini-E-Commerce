<script setup lang="ts">
/** #121: public page of an association: who it is, where to collect, what it sells. */
import { onMounted, ref, watch } from 'vue'

import { fetchAssociation } from '@/api/associations'
import { ApiError } from '@/api/http'
import { fetchCatalog } from '@/api/products'
import type { Association, Product } from '@/api/types'
import AssoLogo from '@/components/association/AssoLogo.vue'
import ProductCard from '@/components/ProductCard.vue'
import { UiButton } from '@/components/ui'

const props = defineProps<{ slug: string }>()

const association = ref<Association | null>(null)
const products = ref<Product[]>([])
const loading = ref(true)
const notFound = ref(false)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  notFound.value = false
  error.value = null
  association.value = null
  products.value = []
  try {
    const [found, page] = await Promise.all([
      fetchAssociation(props.slug),
      fetchCatalog({ association: props.slug, limit: 100 }),
    ])
    association.value = found
    products.value = page.items
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound.value = true
    } else {
      error.value =
        e instanceof ApiError && e.status === 0
          ? e.message
          : 'Impossible de charger cette association.'
    }
  } finally {
    loading.value = false
  }
}

onMounted(load)
// Same component reused for another association
watch(() => props.slug, load)
</script>

<template>
  <section class="page">
    <nav class="crumbs" aria-label="Fil d’Ariane">
      <RouterLink :to="{ name: 'associations' }">Associations</RouterLink>
      <template v-if="association">
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{{ association.name }}</span>
      </template>
    </nav>

    <p v-if="loading" role="status" class="state">Chargement de l’association…</p>

    <div v-else-if="notFound" role="alert" class="state">
      <h1>Association introuvable</h1>
      <p>Cette association n’existe pas ou ne vend plus sur la plateforme.</p>
      <UiButton :to="{ name: 'associations' }" variant="secondary">
        Voir les associations
      </UiButton>
    </div>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <template v-else-if="association">
      <header class="hero">
        <AssoLogo :initials="association.initials" size="lg" />
        <div class="hero__body">
          <h1 class="hero__name">{{ association.name }}</h1>
          <p v-if="association.description" class="hero__description">
            {{ association.description }}
          </p>
        </div>
      </header>

      <div class="pickup">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
          <circle cx="12" cy="9" r="2.5" />
        </svg>
        <p>
          <strong>Retrait des commandes</strong>
          <span>{{
            association.pickupLocation ?? 'Lieu communiqué quand la commande est prête'
          }}</span>
        </p>
      </div>

      <section class="products" aria-labelledby="products-title">
        <div class="products__head">
          <h2 id="products-title" class="products__title">
            Ses <span class="serif">produits</span>
            <span class="products__count">{{ products.length }}</span>
          </h2>
          <RouterLink
            v-if="products.length > 0"
            :to="{ name: 'catalog', query: { association: association.slug } }"
          >
            Rechercher et trier dans le catalogue →
          </RouterLink>
        </div>

        <p v-if="products.length === 0" class="state">
          Cette association ne vend rien pour le moment. Revenez bientôt !
        </p>
        <ul v-else class="grid">
          <li v-for="product in products" :key="product.id"><ProductCard :product="product" /></li>
        </ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.page {
  padding: var(--space-5) 0 var(--space-7);
}

.crumbs {
  margin-bottom: var(--space-5);
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.crumbs a {
  color: inherit;
}

.hero {
  display: flex;
  align-items: center;
  gap: var(--space-5);
}

.hero__name {
  margin: 0;
  font-size: clamp(2.25rem, 5vw, 3.25rem);
  line-height: 1.05;
  letter-spacing: -0.03em;
}

.hero__description {
  margin: var(--space-2) 0 0;
  max-width: 640px;
  font-size: var(--text-lg);
  line-height: 1.55;
  color: var(--color-muted);
}

.pickup {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-5);
  padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-lg);
  background: var(--color-surface-muted);
}

.pickup svg {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
}

.pickup p {
  margin: 0;
  display: flex;
  flex-direction: column;
}

.products {
  margin-top: var(--space-7);
}

.products__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.products__title {
  margin: 0;
  font-size: 1.75rem;
}

.products__count {
  margin-left: var(--space-2);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-muted);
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

.state p {
  margin-top: 0;
}

@media (max-width: 560px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
