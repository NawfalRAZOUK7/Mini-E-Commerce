<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { createProduct, deleteProduct, updateProduct } from '@/api/admin'
import { fetchAssociations } from '@/api/associations'
import { ApiError } from '@/api/http'
import { fetchProducts } from '@/api/products'
import type { Association, Product, ProductInput } from '@/api/types'
import ProductForm from '@/components/admin/ProductForm.vue'
import { formatPrice } from '@/utils/format'

/** Same threshold as the catalog badge. */
const LOW_STOCK = 5

const products = ref<Product[]>([])
const associations = ref<Association[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

/** null: no form; 'new': create; a product: edit it. */
const editing = ref<Product | 'new' | null>(null)
const saving = ref(false)
/** Product waiting for a second click on "Confirmer". */
const confirmingId = ref<number | null>(null)

function messageOf(e: unknown, fallback: string): string {
  return e instanceof ApiError && (e.status === 400 || e.status === 0) ? e.message : fallback
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    ;[products.value, associations.value] = await Promise.all([
      fetchProducts(),
      fetchAssociations(),
    ])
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
      <h1>Gestion des produits</h1>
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

    <p v-else-if="products.length === 0" class="state">Aucun produit dans le catalogue.</p>

    <table v-else class="table">
      <thead>
        <tr>
          <th scope="col">Produit</th>
          <th scope="col" class="num">Prix</th>
          <th scope="col" class="num">Stock</th>
          <th scope="col"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="product in products" :key="product.id">
          <td>{{ product.name }}</td>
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

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
