<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'

import { fetchAssociations } from '@/api/associations'
import { fetchCategories } from '@/api/categories'
import { ApiError } from '@/api/http'
import { fetchCatalog, type CatalogSort } from '@/api/products'
import type { Association, Category, Product } from '@/api/types'
import ProductCard from '@/components/ProductCard.vue'
import { UiButton, UiChip, UiSelect } from '@/components/ui'

/** Products per page (#86); also the number of placeholder cards while loading. */
const PAGE_SIZE = 12
/** Wait for the customer to stop typing before searching. */
const SEARCH_DELAY = 300

const SORTS: ReadonlyArray<{ value: CatalogSort; label: string }> = [
  { value: 'name', label: 'Nom (A → Z)' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'newest', label: 'Nouveautés' },
]

const route = useRoute()
const router = useRouter()

const products = ref<Product[]>([])
const total = ref(0)
const associations = ref<Association[]>([])
/** #122: only the categories that have products on sale are offered as filters. */
const categories = ref<Category[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

/* Every filter lives in the URL: it survives a reload and can be shared. */
function text(name: string): string {
  const value = route.query[name]
  return typeof value === 'string' ? value : ''
}
const q = computed(() => text('q').trim())
const selected = computed(() => text('association') || null)
const selectedCategory = computed(() => text('category') || null)
const sort = computed<CatalogSort>(() => {
  const value = text('sort')
  return SORTS.some((s) => s.value === value) ? (value as CatalogSort) : 'name'
})
const page = computed(() => {
  const value = Number.parseInt(text('page'), 10)
  return Number.isInteger(value) && value > 1 ? value : 1
})
const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const filtered = computed(
  () => q.value !== '' || selected.value !== null || selectedCategory.value !== null,
)

/** Changes some filters; any change but the page itself starts again at page 1. */
function update(changes: Record<string, string | number | null>): void {
  const query: LocationQueryRaw = { ...route.query }
  if (!('page' in changes)) delete query.page
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === '' || (key === 'page' && value === 1)) delete query[key]
    else query[key] = String(value)
  }
  void router.replace({ query })
}

const searchText = ref(q.value)
let searchTimer: ReturnType<typeof setTimeout> | undefined
function onSearch(): void {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => update({ q: searchText.value.trim() || null }), SEARCH_DELAY)
}
// Back / forward in the browser: the box follows the URL
watch(q, (value) => {
  if (value !== searchText.value.trim()) searchText.value = value
})
onBeforeUnmount(() => clearTimeout(searchTimer))

const sortModel = computed({
  get: () => sort.value,
  set: (value: string | number) => update({ sort: value === 'name' ? null : String(value) }),
})

function clearFilters(): void {
  clearTimeout(searchTimer)
  searchText.value = ''
  update({ q: null, association: null, category: null })
}

function goTo(target: number): void {
  update({ page: target })
  window.scrollTo?.({ top: 0, behavior: 'smooth' })
}

/** Only the answer to the latest request is shown (typing fast sends several). */
let latest = 0
async function load(): Promise<void> {
  const ticket = ++latest
  loading.value = true
  error.value = null
  try {
    const result = await fetchCatalog({
      q: q.value || undefined,
      association: selected.value ?? undefined,
      category: selectedCategory.value ?? undefined,
      sort: sort.value === 'name' ? undefined : sort.value,
      page: page.value,
      limit: PAGE_SIZE,
    })
    if (ticket !== latest) return
    products.value = result.items
    total.value = result.total
  } catch (e) {
    if (ticket !== latest) return
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger le catalogue.'
  } finally {
    if (ticket === latest) loading.value = false
  }
}

watch([q, selected, selectedCategory, sort, page], load, { immediate: true })

onMounted(async () => {
  // Without one of the lists, the catalog still works: no chips for it
  const [listed, kinds] = await Promise.allSettled([fetchAssociations(), fetchCategories()])
  if (listed.status === 'fulfilled') associations.value = listed.value
  if (kinds.status === 'fulfilled') {
    categories.value = kinds.value.filter(
      (c) => c.productCount > 0 || c.slug === selectedCategory.value,
    )
  }
})
</script>

<template>
  <section class="catalog">
    <header class="intro">
      <h1 class="intro__title">Le <span class="serif">catalogue</span></h1>
      <p class="intro__text">
        Tous les produits des associations de l’université, au même endroit.
      </p>
    </header>

    <div class="toolbar">
      <label class="search">
        <span class="sr-only">Rechercher un produit</span>
        <svg class="search__icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="m13 13 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <input
          v-model="searchText"
          name="q"
          type="search"
          maxlength="100"
          placeholder="Rechercher un sweat, un mug…"
          class="search__input"
          @input="onSearch"
        />
      </label>
      <UiSelect v-model="sortModel" label="Trier par" name="sort" :options="SORTS" class="sort" />
    </div>

    <div
      v-if="associations.length > 1"
      class="filters"
      role="group"
      aria-label="Filtrer par association"
    >
      <UiChip :selected="selected === null" @update:selected="update({ association: null })">
        Toutes
      </UiChip>
      <UiChip
        v-for="association in associations"
        :key="association.slug"
        :selected="selected === association.slug"
        @update:selected="update({ association: association.slug })"
      >
        {{ association.name }}
      </UiChip>
    </div>

    <div
      v-if="categories.length > 1"
      class="filters"
      role="group"
      aria-label="Filtrer par catégorie"
    >
      <UiChip :selected="selectedCategory === null" @update:selected="update({ category: null })">
        Tout
      </UiChip>
      <UiChip
        v-for="category in categories"
        :key="category.slug"
        :selected="selectedCategory === category.slug"
        @update:selected="update({ category: category.slug })"
      >
        {{ category.name }}
      </UiChip>
    </div>

    <div v-if="loading" class="grid grid--loading" aria-hidden="true">
      <div v-for="n in PAGE_SIZE" :key="n" class="skeleton" />
    </div>
    <p v-if="loading" role="status" class="sr-only">Chargement des produits…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <div v-else-if="total === 0 && filtered" class="state">
      <p>Aucun produit ne correspond à votre recherche.</p>
      <UiButton variant="ghost" @click="clearFilters">Effacer les filtres</UiButton>
    </div>

    <p v-else-if="total === 0" class="state">Aucun produit pour le moment. Revenez bientôt !</p>

    <template v-else>
      <p class="count" aria-live="polite">
        {{ total }} produit{{ total > 1 ? 's' : '' }}
        <template v-if="pages > 1"> · page {{ page }} sur {{ pages }}</template>
      </p>

      <ul class="grid">
        <li v-for="product in products" :key="product.id">
          <ProductCard :product="product" />
        </li>
      </ul>

      <nav v-if="pages > 1" class="pager" aria-label="Pages du catalogue">
        <UiButton variant="ghost" :disabled="page <= 1" @click="goTo(page - 1)">
          ← Précédente
        </UiButton>
        <span class="pager__info">Page {{ page }} sur {{ pages }}</span>
        <UiButton variant="ghost" :disabled="page >= pages" @click="goTo(page + 1)">
          Suivante →
        </UiButton>
      </nav>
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

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.search {
  position: relative;
  flex: 1 1 280px;
}

.search__icon {
  position: absolute;
  left: 14px;
  top: 50%;
  width: 18px;
  height: 18px;
  transform: translateY(-50%);
  color: var(--color-muted);
  pointer-events: none;
}

.search__input {
  width: 100%;
  min-height: 46px;
  padding: 0 var(--space-4) 0 42px;
  font: inherit;
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 999px;
}

.search__input:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.sort {
  flex: 0 0 200px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  margin-top: var(--space-6);
}

.pager__info {
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.count {
  margin: var(--space-5) 0 var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.grid--loading {
  margin-top: var(--space-5);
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
  margin-top: var(--space-5);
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
