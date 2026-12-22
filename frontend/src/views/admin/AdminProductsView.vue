<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  createProduct,
  deleteProduct,
  fetchManagedProducts,
  reactivateProduct,
  updateProduct,
} from '@/api/admin'
import { fetchAssociations } from '@/api/associations'
import { ApiError } from '@/api/http'
import type { Association, ManagedProduct, Product, ProductInput } from '@/api/types'
import ProductForm from '@/components/admin/ProductForm.vue'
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
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

/** null: no form; 'new': create; a product: edit it. */
const editing = ref<Product | 'new' | null>(null)
const saving = ref(false)
/** Product waiting for a second click on "Confirmer". */
const confirmingId = ref<number | null>(null)

const activeProducts = computed(() => products.value.filter((p) => p.isActive))
const removedProducts = computed(() => products.value.filter((p) => !p.isActive))

/** The manager's association (name shown in the title). */
const ownAssociation = computed(() => associations.value.find((a) => a.id === props.associationId))
const title = computed(() =>
  isManagerPage.value
    ? `Produits de ${ownAssociation.value?.name ?? 'mon association'}`
    : 'Gestion des produits',
)

function messageOf(e: unknown, fallback: string): string {
  return e instanceof ApiError && (e.status === 400 || e.status === 0) ? e.message : fallback
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const [managed, all] = await Promise.all([fetchManagedProducts(), fetchAssociations()])
    products.value = managed
    // A manager can only sell for their own association: the form has nothing to choose
    associations.value = isManagerPage.value ? all.filter((a) => a.id === props.associationId) : all
  } catch (e) {
    error.value = messageOf(e, 'Impossible de charger les produits.')
  } finally {
    loading.value = false
  }
}

async function save(input: ProductInput): Promise<void> {
  saving.value = true
  error.value = null
  try {
    if (editing.value === 'new') {
      const created = await createProduct(input)
      notice.value = `« ${created.name} » a été ajouté.`
    } else if (editing.value) {
      const updated = await updateProduct(editing.value.id, input)
      notice.value = `« ${updated.name} » a été modifié.`
    }
    editing.value = null
    await load()
  } catch (e) {
    error.value = messageOf(e, 'L’enregistrement a échoué.')
  } finally {
    saving.value = false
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

function startEditing(target: Product | 'new'): void {
  notice.value = null
  confirmingId.value = null
  editing.value = target
}

onMounted(load)
</script>

<template>
  <section>
    <header class="toolbar">
      <h1>{{ title }}</h1>
      <button v-if="!editing" type="button" class="button" @click="startEditing('new')">
        Nouveau produit
      </button>
    </header>

    <p v-if="notice" role="status" class="notice">{{ notice }}</p>
    <p v-if="error" role="alert" class="form__error">{{ error }}</p>

    <ProductForm
      v-if="editing"
      :key="editing === 'new' ? 'new' : editing.id"
      class="editor"
      :product="editing === 'new' ? null : editing"
      :associations="associations"
      :submitting="saving"
      @submit="save"
      @cancel="editing = null"
    />

    <p v-if="loading" role="status" class="state">Chargement des produits…</p>

    <template v-else>
      <p v-if="activeProducts.length === 0" class="state">
        {{
          isManagerPage
            ? 'Ton association n’a encore aucun produit en vente.'
            : 'Aucun produit dans le catalogue.'
        }}
      </p>

      <table v-else class="table">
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
            <td>{{ product.name }}</td>
            <td v-if="!isManagerPage">{{ product.association.name }}</td>
            <td class="num">{{ formatPrice(product.price) }}</td>
            <td class="num" :class="{ low: product.stock <= LOW_STOCK }">{{ product.stock }}</td>
            <td class="actions">
              <button type="button" class="button button--ghost" @click="startEditing(product)">
                Modifier
              </button>
              <button
                type="button"
                class="button button--ghost danger"
                :aria-label="
                  confirmingId === product.id
                    ? `Confirmer la suppression de ${product.name}`
                    : `Supprimer ${product.name}`
                "
                @click="remove(product)"
              >
                {{ confirmingId === product.id ? 'Confirmer ?' : 'Supprimer' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <section v-if="removedProducts.length > 0" class="removed" aria-labelledby="removed-title">
        <h2 id="removed-title">Retirés du catalogue</h2>
        <ul class="removed__list">
          <li v-for="product in removedProducts" :key="product.id" class="removed__item">
            <span>
              {{ product.name }}
              <span v-if="!isManagerPage" class="removed__asso"
                >· {{ product.association.name }}</span
              >
            </span>
            <button
              type="button"
              class="button button--ghost"
              :aria-label="`Remettre en vente ${product.name}`"
              @click="reactivate(product)"
            >
              Remettre en vente
            </button>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.toolbar h1 {
  margin: 0;
}

.notice {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  background: var(--color-success-soft);
  color: var(--color-success);
}

.editor {
  margin-bottom: var(--space-5);
}

.state {
  padding: var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius);
}

.table {
  width: 100%;
  border-collapse: collapse;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.table th,
.table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  text-align: left;
}

.table .num {
  text-align: right;
}

.low {
  color: var(--color-danger);
  font-weight: 700;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}

.danger {
  color: var(--color-danger);
  border-color: var(--color-danger);
}

.removed {
  margin-top: var(--space-5);
}

.removed h2 {
  font-size: 1.05rem;
  margin: 0 0 var(--space-2);
  color: var(--color-muted);
}

.removed__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius);
}

.removed__item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  color: var(--color-muted);
}

.removed__item + .removed__item {
  border-top: 1px dashed var(--color-border);
}

.removed__asso {
  font-size: 0.9em;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
