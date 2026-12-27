<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  createProduct,
  deleteProduct,
  fetchManagedProducts,
  reactivateProduct,
  updateProduct,
  uploadProductImage,
} from '@/api/admin'
import { fetchAssociations } from '@/api/associations'
import { fetchCategories } from '@/api/categories'
import { ApiError } from '@/api/http'
import type {
  Association,
  CategorySummary,
  ManagedProduct,
  Product,
  ProductInput,
} from '@/api/types'
import ProductForm from '@/components/admin/ProductForm.vue'
import VariantsEditor from '@/components/admin/VariantsEditor.vue'
import { UiAlert, UiBadge, UiButton } from '@/components/ui'
import { formatPrice } from '@/utils/format'

/**
 * Products of the back office, shared by two pages:
 * - admin (/admin/products): every product, of every association;
 * - manager (/manager/products): only the products of their association (BR12).
 * The API applies the same rule, this page only hides what cannot be done.
 */
const props = defineProps<{
  /** Set on the manager page: the association whose products are managed. */
  associationId?: number | null
}>()

/** Same threshold as the catalog badge. */
const LOW_STOCK = 5

const isManagerPage = computed(() => props.associationId != null)

const products = ref<ManagedProduct[]>([])
const associations = ref<Association[]>([])
/** #122: offered in the form; the form still works without them. */
const categories = ref<CategorySummary[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

/** null: no form; 'new': create; a product: edit it. */
const editing = ref<ManagedProduct | 'new' | null>(null)
const saving = ref(false)
/** Product waiting for a second click on "Confirmer". */
const confirmingId = ref<number | null>(null)

const activeProducts = computed(() => products.value.filter((p) => p.isActive))
const removedProducts = computed(() => products.value.filter((p) => !p.isActive))

/** The manager's association (name shown in the title). */
const ownAssociation = computed(() => associations.value.find((a) => a.id === props.associationId))
/** Title in two parts: the second one is drawn in the serif font. */
const title = computed(() =>
  isManagerPage.value
    ? { start: 'Produits de', highlight: ownAssociation.value?.name ?? 'mon association' }
    : { start: 'Gestion des', highlight: 'produits' },
)
/** #83: products to restock soon, the emptiest first. */
const lowStock = computed(() =>
  activeProducts.value.filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock),
)
const lowStockCount = computed(() => lowStock.value.length)

function messageOf(e: unknown, fallback: string): string {
  return e instanceof ApiError && (e.status === 400 || e.status === 0) ? e.message : fallback
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const [managed, all, kinds] = await Promise.all([
      fetchManagedProducts(),
      fetchAssociations(),
      fetchCategories().catch(() => []),
    ])
    categories.value = kinds
    products.value = managed
    // A manager can only sell for their own association: the form has nothing to choose
    associations.value = isManagerPage.value ? all.filter((a) => a.id === props.associationId) : all
  } catch (e) {
    error.value = messageOf(e, 'Impossible de charger les produits.')
  } finally {
    loading.value = false
  }
}

async function save(input: ProductInput, image: File | null = null): Promise<void> {
  saving.value = true
  error.value = null
  try {
    let saved: Product | null = null
    if (editing.value === 'new') {
      saved = await createProduct(input)
      notice.value = `« ${saved.name} » a été ajouté.`
    } else if (editing.value) {
      saved = await updateProduct(editing.value.id, input)
      notice.value = `« ${saved.name} » a été modifié.`
    }
    // The photo goes once the product exists (it needs its id)
    const photoProblem = saved && image ? await sendImage(saved, image) : null
    editing.value = null
    await load()
    if (photoProblem) {
      notice.value = null
      error.value = photoProblem
    }
  } catch (e) {
    error.value = messageOf(e, 'L’enregistrement a échoué.')
  } finally {
    saving.value = false
  }
}

/** The product is saved even if its photo is refused: returns what to say then. */
async function sendImage(product: Product, image: File): Promise<string | null> {
  try {
    await uploadProductImage(product.id, image)
    return null
  } catch (e) {
    const why = messageOf(e, 'l’envoi a échoué.')
    return `« ${product.name} » est enregistré, mais pas sa photo : ${why}`
  }
}

async function remove(product: Product): Promise<void> {
  if (confirmingId.value !== product.id) {
    confirmingId.value = product.id
    return
  }
  confirmingId.value = null
  error.value = null
  try {
    await deleteProduct(product.id)
    notice.value = `« ${product.name} » a été retiré du catalogue.`
    await load()
  } catch (e) {
    error.value = messageOf(e, 'La suppression a échoué.')
  }
}

async function reactivate(product: Product): Promise<void> {
  error.value = null
  try {
    await reactivateProduct(product.id)
    notice.value = `« ${product.name} » est de nouveau en vente.`
    await load()
  } catch (e) {
    error.value = messageOf(e, 'La remise en vente a échoué.')
  }
}

/** #118: the variants changed: reload, so the stock (their sum) is up to date. */
async function onVariantsChanged(): Promise<void> {
  const id = editing.value !== 'new' ? editing.value?.id : undefined
  await load()
  const fresh = products.value.find((p) => p.id === id)
  if (fresh) editing.value = fresh
}

function activeVariantCount(product: ManagedProduct): number {
  return (product.variants ?? []).filter((v) => v.isActive).length
}

function startEditing(target: ManagedProduct | 'new'): void {
  notice.value = null
  confirmingId.value = null
  editing.value = target
}

onMounted(load)
</script>

<template>
  <section class="bo-page">
    <header class="bo-head">
      <div>
        <h1 class="bo-title">
          {{ title.start }} <span class="serif">{{ title.highlight }}</span>
        </h1>
        <p class="bo-lead">
          {{
            isManagerPage
              ? 'Les produits que ton association vend sur la plateforme.'
              : 'Les produits de toutes les associations.'
          }}
        </p>
      </div>
      <UiButton v-if="!editing" size="lg" @click="startEditing('new')">Nouveau produit</UiButton>
    </header>

    <UiAlert v-if="notice" tone="success">{{ notice }}</UiAlert>
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>

    <ProductForm
      v-if="editing"
      :key="editing === 'new' ? 'new' : editing.id"
      :product="editing === 'new' ? null : editing"
      :associations="associations"
      :categories="categories"
      :submitting="saving"
      @submit="save"
      @cancel="editing = null"
    />
    <!-- #123: a ticket has no sizes: its stock is its seats -->
    <VariantsEditor
      v-if="editing && editing !== 'new' && editing.type !== 'TICKET'"
      :product="editing"
      @changed="onVariantsChanged"
    />
    <p v-else-if="editing === 'new'" class="bo-muted variants-hint">
      Les tailles et couleurs s’ajoutent une fois le produit enregistré.
    </p>

    <p v-if="loading" role="status" class="bo-state">Chargement des produits…</p>

    <template v-else>
      <dl class="bo-stats">
        <div class="bo-stat bo-stat--brand">
          <dt>Produits en vente</dt>
          <dd>{{ activeProducts.length }}</dd>
        </div>
        <div class="bo-stat" :class="{ 'bo-stat--danger': lowStockCount > 0 }">
          <dt>Stock faible (≤ {{ LOW_STOCK }})</dt>
          <dd>{{ lowStockCount }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Retirés du catalogue</dt>
          <dd>{{ removedProducts.length }}</dd>
        </div>
      </dl>

      <UiAlert v-if="lowStockCount > 0" tone="warning" title="Stock à surveiller" class="low-alert">
        {{ lowStock.map((p) => `${p.name} (${p.stock === 0 ? 'épuisé' : p.stock})`).join(' · ') }}
      </UiAlert>

      <p v-if="activeProducts.length === 0" class="bo-state">
        {{
          isManagerPage
            ? 'Ton association n’a encore aucun produit en vente.'
            : 'Aucun produit dans le catalogue.'
        }}
      </p>

      <div v-else class="bo-panel">
        <table class="bo-table">
          <thead>
            <tr>
              <th scope="col">Produit</th>
              <th v-if="!isManagerPage" scope="col">Association</th>
              <th scope="col" class="num">Prix</th>
              <th scope="col" class="num">Stock</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="product in activeProducts" :key="product.id">
              <td class="strong">
                {{ product.name }}
                <span v-if="activeVariantCount(product) > 0" class="bo-muted sizes">
                  {{ activeVariantCount(product) }} variante{{
                    activeVariantCount(product) > 1 ? 's' : ''
                  }}
                </span>
              </td>
              <td v-if="!isManagerPage">{{ product.association.name }}</td>
              <td class="num">{{ formatPrice(product.price) }}</td>
              <td class="num">
                <UiBadge v-if="product.stock <= LOW_STOCK" tone="danger" class="low">
                  {{ product.stock }}
                </UiBadge>
                <template v-else>{{ product.stock }}</template>
              </td>
              <td>
                <div class="actions">
                  <UiButton size="sm" variant="secondary" @click="startEditing(product)">
                    Modifier
                  </UiButton>
                  <UiButton
                    size="sm"
                    :variant="confirmingId === product.id ? 'danger' : 'ghost'"
                    :aria-label="
                      confirmingId === product.id
                        ? `Confirmer la suppression de ${product.name}`
                        : `Supprimer ${product.name}`
                    "
                    @click="remove(product)"
                  >
                    {{ confirmingId === product.id ? 'Confirmer ?' : 'Supprimer' }}
                  </UiButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <section
        v-if="removedProducts.length > 0"
        class="bo-panel removed"
        aria-labelledby="removed-title"
      >
        <h2 id="removed-title" class="bo-panel__title">Retirés du catalogue</h2>
        <ul class="removed__list">
          <li v-for="product in removedProducts" :key="product.id" class="removed__item">
            <span>
              {{ product.name }}
              <span v-if="!isManagerPage" class="bo-muted">· {{ product.association.name }}</span>
            </span>
            <UiButton
              size="sm"
              variant="secondary"
              :aria-label="`Remettre en vente ${product.name}`"
              @click="reactivate(product)"
            >
              Remettre en vente
            </UiButton>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

.removed__list {
  list-style: none;
  margin: 0;
  padding: 0 20px 12px;
}

.removed__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: 12px 0;
  color: var(--color-muted);
}

.removed__item + .removed__item {
  border-top: 1px solid var(--color-border);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
.sizes {
  display: block;
  font-size: 0.8125rem;
  font-weight: 400;
}

.variants-hint {
  margin: var(--space-3) 0 0;
}
</style>
