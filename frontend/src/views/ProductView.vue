<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { ApiError } from '@/api/http'
import { fetchProduct, fetchProducts } from '@/api/products'
import type { Product, Variant } from '@/api/types'
import FavoriteButton from '@/components/FavoriteButton.vue'
import ProductArt from '@/components/ProductArt.vue'
import ProductCard from '@/components/ProductCard.vue'
import { UiButton, UiChip } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'
import { useFavoritesStore } from '@/stores/favorites'
import { maxQuantity, useCartStore } from '@/stores/cart'
import { formatEventDate } from '@/utils/event'
import { formatPrice } from '@/utils/format'
import { ART_TINTS, productArtKind } from '@/utils/productArt'

const props = defineProps<{ id: number }>()

/** Below this stock, the page warns that few items are left. */
const LOW_STOCK = 5
/** Other products of the same association shown under the product. */
const RELATED = 4

const product = ref<Product | null>(null)
const related = ref<Product[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notFound = ref(false)

const cart = useCartStore()
const auth = useAuthStore()
const favorites = useFavoritesStore()

/** #125: out of stock, a customer can ask for an email when it is back. */
const canWait = computed(
  () => !!product.value && product.value.stock === 0 && !pastEvent.value && canOrder.value,
)
const alertError = ref<string | null>(null)
async function toggleAlert(): Promise<void> {
  if (!product.value) return
  alertError.value = null
  try {
    await favorites.toggleAlert(product.value.id)
  } catch {
    alertError.value = 'Ta demande n’a pas pu être enregistrée. Réessaie.'
  }
}
/** Quantity chosen with the − / + buttons. */
const quantity = ref(1)
/** Message shown under the button after a click. */
const cartMessage = ref<string | null>(null)
/** #118: the size or colour chosen (BR16: each has its own stock and price). */
const variantId = ref<number | null>(null)

const kind = computed(() => productArtKind(product.value?.name ?? ''))
const variants = computed<Variant[]>(() => product.value?.variants ?? [])
const hasVariants = computed(() => variants.value.length > 0)
const variant = computed(() => variants.value.find((v) => v.id === variantId.value) ?? null)
/** What is sold: the chosen variant, or the product itself when it has none. */
const sold = computed(() => variant.value ?? (hasVariants.value ? null : product.value))

const price = computed(() => {
  const base = product.value?.price ?? 0
  if (variant.value) return formatPrice(base + variant.value.priceDelta)
  const deltas = variants.value.map((v) => v.priceDelta)
  // Sizes at different prices and none chosen yet: the lowest one
  return deltas.length > 0 && new Set(deltas).size > 1
    ? `Dès ${formatPrice(base + Math.min(...deltas))}`
    : formatPrice(base + (deltas[0] ?? 0))
})

const inCart = computed(() =>
  product.value && sold.value ? cart.quantityOf(product.value.id, variant.value?.id ?? null) : 0,
)
/** How many more can still go into the cart (stock and per-product limit). */
const room = computed(() => (sold.value ? maxQuantity(sold.value) - inCart.value : 0))
/** #123: a ticket for an event that has started can no longer be bought. */
const pastEvent = computed(() => {
  const event = product.value?.event
  return !!event && new Date(event.startsAt).getTime() <= Date.now()
})
const canAdd = computed(() => room.value > 0 && !pastEvent.value)

function choose(id: number): void {
  variantId.value = id
  quantity.value = 1
  cartMessage.value = null
}
/** Staff members manage the shop, they do not order (only customers can checkout). */
const canOrder = computed(() => !auth.isAdmin && !auth.isManager)

const stock = computed(() => {
  const left = (variant.value ?? product.value)?.stock ?? 0
  // #123: a ticket's stock is its seats
  if (product.value?.event) {
    if (pastEvent.value) return { tone: 'out', label: 'Événement passé' }
    if (left === 0) return { tone: 'out', label: 'Complet' }
    if (left <= LOW_STOCK) return { tone: 'low', label: `Plus que ${left} places` }
    return { tone: 'ok', label: `${left} places disponibles` }
  }
  if (left === 0) return { tone: 'out', label: 'Rupture de stock' }
  if (left <= LOW_STOCK) return { tone: 'low', label: `Plus que ${left} en stock` }
  return { tone: 'ok', label: `En stock · ${left} disponibles` }
})

function step(delta: number): void {
  quantity.value = Math.min(Math.max(quantity.value + delta, 1), Math.max(room.value, 1))
}

function addToCart(): void {
  if (!product.value) return
  cartMessage.value = cart.add(product.value, quantity.value, variant.value)
    ? 'Ajouté au panier.'
    : 'Quantité maximale atteinte pour ce produit.'
  quantity.value = 1
}

/** Other products of the association: a failure here must not hide the product. */
async function loadRelated(current: Product): Promise<void> {
  try {
    const all = await fetchProducts(current.association.slug)
    related.value = all.filter((p) => p.id !== current.id).slice(0, RELATED)
  } catch {
    related.value = []
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  notFound.value = false
  cartMessage.value = null
  quantity.value = 1
  variantId.value = null
  product.value = null
  related.value = []
  try {
    product.value = await fetchProduct(props.id)
    // A single size: nothing to choose
    if (product.value.variants?.length === 1) variantId.value = product.value.variants[0]!.id
    void loadRelated(product.value)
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

onMounted(() => {
  void load()
  void favorites.ensureLoaded()
})
// Same component reused for another product: load the new one
watch(() => props.id, load)
</script>

<template>
  <section class="page">
    <nav class="crumbs" aria-label="Fil d’Ariane">
      <RouterLink :to="{ name: 'catalog' }">Catalogue</RouterLink>
      <template v-if="product">
        <span aria-hidden="true"> / </span>
        <RouterLink :to="{ name: 'catalog', query: { association: product.association.slug } }">
          {{ product.association.name }}
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span aria-current="page" class="crumbs__current">{{ product.name }}</span>
      </template>
    </nav>

    <p v-if="loading" role="status" class="state">Chargement du produit…</p>

    <div v-else-if="notFound" role="alert" class="state">
      <h1>Produit introuvable</h1>
      <p>Ce produit n’existe plus ou n’est plus proposé à la vente.</p>
      <UiButton :to="{ name: 'catalog' }" variant="secondary">Retour au catalogue</UiButton>
    </div>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <template v-else-if="product">
      <article class="detail">
        <div class="detail__media" :style="{ background: ART_TINTS[kind] }">
          <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
          <div v-else class="detail__art"><ProductArt :kind="kind" /></div>
        </div>

        <div class="detail__body">
          <div class="detail__tags">
            <RouterLink
              :to="{ name: 'association', params: { slug: product.association.slug } }"
              class="asso"
            >
              <span class="asso__initials" aria-hidden="true">{{
                product.association.initials
              }}</span>
              <span class="asso__name">{{ product.association.name }}</span>
            </RouterLink>
            <!-- #122: the other products of the same category -->
            <RouterLink
              v-if="product.category"
              :to="{ name: 'catalog', query: { category: product.category.slug } }"
              class="category"
            >
              {{ product.category.name }}
            </RouterLink>
          </div>

          <div class="detail__title">
            <h1 class="detail__name">{{ product.name }}</h1>
            <FavoriteButton :product-id="product.id" :name="product.name" />
          </div>
          <p class="detail__price">{{ price }}</p>
          <!-- #123: the event of a ticket -->
          <p v-if="product.event" class="detail__event">
            <strong>{{ formatEventDate(product.event.startsAt) }}</strong>
            <span>{{ product.event.place }}</span>
          </p>
          <p class="detail__stock" :class="`detail__stock--${stock.tone}`">
            <span aria-hidden="true">● </span>{{ stock.label }}
          </p>
          <p v-if="product.description" class="detail__description">{{ product.description }}</p>

          <fieldset v-if="hasVariants" class="variants">
            <legend class="variants__legend">
              Taille / couleur<span v-if="variant"> : {{ variant.label }}</span>
            </legend>
            <div class="variants__list">
              <UiChip
                v-for="v in variants"
                :key="v.id"
                :selected="v.id === variantId"
                :disabled="v.stock === 0"
                :class="{ 'variants__chip--out': v.stock === 0 }"
                :title="v.stock === 0 ? 'Épuisée' : undefined"
                @update:selected="choose(v.id)"
              >
                {{ v.label }}
              </UiChip>
            </div>
          </fieldset>

          <div v-if="canOrder" class="detail__actions">
            <div v-if="sold && sold.stock > 0" class="stepper">
              <button
                type="button"
                aria-label="Retirer un"
                :disabled="quantity <= 1"
                @click="step(-1)"
              >
                −
              </button>
              <span aria-live="polite" :aria-label="`Quantité : ${quantity}`">{{ quantity }}</span>
              <button
                type="button"
                aria-label="Ajouter un"
                :disabled="quantity >= room"
                @click="step(1)"
              >
                +
              </button>
            </div>
            <UiButton size="lg" class="detail__add" :disabled="!canAdd" @click="addToCart">
              {{
                pastEvent
                  ? 'Événement passé'
                  : product.stock === 0
                    ? 'Indisponible'
                    : sold === null
                      ? 'Choisissez une taille'
                      : sold.stock === 0
                        ? 'Indisponible'
                        : product.event
                          ? 'Prendre un billet'
                          : 'Ajouter au panier'
              }}
            </UiButton>
          </div>
          <!-- #125 -->
          <div v-if="canWait" class="wait">
            <template v-if="favorites.isCustomer">
              <p v-if="favorites.isAlerted(product.id)" role="status" class="wait__text">
                ✓ Tu recevras un email dès son retour.
                <button type="button" class="wait__link" @click="toggleAlert">Annuler</button>
              </p>
              <UiButton v-else variant="secondary" @click="toggleAlert">
                Me prévenir de son retour
              </UiButton>
              <p v-if="alertError" role="alert" class="wait__error">{{ alertError }}</p>
            </template>
            <RouterLink
              v-else
              :to="{ name: 'login', query: { redirect: `/products/${product.id}` } }"
              class="wait__link"
            >
              Connecte-toi pour être prévenu de son retour
            </RouterLink>
          </div>
          <p v-if="canOrder && inCart > 0" class="detail__note">
            {{ inCart }} dans votre panier ·
            <RouterLink :to="{ name: 'cart' }">Voir le panier</RouterLink>
          </p>
          <p v-if="cartMessage" role="status" class="detail__note">{{ cartMessage }}</p>

          <ul class="infos">
            <li class="info">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
              <span>
                <strong>Retrait sur le campus</strong> · auprès de l’association, dès que la
                commande est prête.
              </span>
            </li>
            <li class="info">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span><strong>Paiement simulé</strong> · aucune somme n’est débitée.</span>
            </li>
          </ul>
        </div>
      </article>

      <section v-if="related.length > 0" class="related" aria-labelledby="related-title">
        <h2 id="related-title" class="related__title">
          Du même <span class="serif">{{ product.association.initials }}</span>
        </h2>
        <ul class="related__grid">
          <li v-for="other in related" :key="other.id"><ProductCard :product="other" /></li>
        </ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.page {
  padding: var(--space-6) 0 var(--space-7);
}

.crumbs {
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.crumbs a {
  color: inherit;
  text-decoration: none;
}

.crumbs a:hover {
  text-decoration: underline;
}

.crumbs__current {
  color: var(--color-text);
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

.state--error p {
  margin-top: 0;
}

.detail {
  margin-top: var(--space-5);
  display: flex;
  flex-wrap: wrap;
  gap: 48px;
}

.detail__media {
  position: relative;
  flex: 1 1 420px;
  aspect-ratio: 1 / 1;
  max-height: 560px;
  border-radius: 32px;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.detail__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail__art {
  position: absolute;
  inset: 22%;
}

.detail__body {
  flex: 1 1 380px;
  min-width: 0;
}

.detail__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.category {
  padding: 6px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  font-size: var(--text-sm);
  color: var(--color-muted);
  text-decoration: none;
}

.category:hover {
  color: var(--color-text);
  border-color: var(--color-muted);
}

.asso {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px 6px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  color: inherit;
  text-decoration: none;
}

.asso__initials {
  /* Visible edge in dark mode, where the ink square meets a dark background */
  box-shadow: inset 0 0 0 1px var(--color-border);
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: var(--color-ink);
  color: var(--color-lime);
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 11px;
}

.asso__name {
  font-size: var(--text-sm);
  font-weight: 600;
}

.detail__name {
  margin: 18px 0 0;
  font-size: clamp(2.25rem, 5vw, 3.25rem);
  line-height: 1.02;
  letter-spacing: -0.035em;
}

.detail__price {
  margin: 18px 0 0;
  font-family: var(--font-heading);
  font-size: 2.25rem;
  font-weight: 700;
}

.variants {
  margin: var(--space-4) 0 0;
  padding: 0;
  border: 0;
}

.variants__legend {
  margin-bottom: var(--space-2);
  padding: 0;
  font-size: var(--text-sm);
  font-weight: 600;
}

.variants__list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.variants__chip--out {
  text-decoration: line-through;
  opacity: 0.5;
  cursor: not-allowed;
}

.detail__title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.wait {
  display: grid;
  gap: var(--space-2);
  justify-items: start;
}

.wait__text {
  margin: 0;
  color: var(--color-success);
  font-weight: 600;
}

.wait__link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}

.wait__error {
  margin: 0;
  color: var(--color-danger);
  font-size: var(--text-sm);
}

.detail__event {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius);
  background: var(--color-surface-muted);
}

.detail__event strong::first-letter {
  text-transform: uppercase;
}

.detail__event span {
  color: var(--color-muted);
}

.detail__stock {
  margin: var(--space-2) 0 0;
  font-weight: 600;
}

.detail__stock--ok {
  color: var(--color-success);
}

.detail__stock--low {
  color: var(--color-warning);
}

.detail__stock--out {
  color: var(--color-danger);
}

.detail__description {
  margin: 22px 0 0;
  max-width: 520px;
  font-size: 1.0625rem;
  line-height: 1.65;
  color: var(--color-muted);
}

.detail__actions {
  margin-top: 26px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
}

.stepper button {
  width: 48px;
  height: 52px;
  border: 0;
  background: none;
  color: var(--color-text);
  font-size: 1.25rem;
  cursor: pointer;
}

.stepper button:disabled {
  color: var(--color-muted);
  cursor: not-allowed;
  opacity: 0.5;
}

.stepper span {
  width: 32px;
  text-align: center;
  font-weight: 700;
}

.detail__note {
  margin: var(--space-3) 0 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.infos {
  list-style: none;
  margin: 30px 0 0;
  padding: 0;
  display: grid;
  gap: 12px;
}

.info {
  display: flex;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 18px;
  background: var(--color-surface-muted);
  font-size: 0.9375rem;
}

.info svg {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.related {
  margin-top: 80px;
}

.related__title {
  margin: 0 0 var(--space-5);
  font-size: clamp(1.75rem, 4vw, 2.25rem);
  letter-spacing: -0.03em;
}

.serif {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 500;
  color: var(--color-primary);
}

.related__grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}

.related__grid > li {
  display: flex;
}

.related__grid > li > * {
  flex: 1;
}
</style>
