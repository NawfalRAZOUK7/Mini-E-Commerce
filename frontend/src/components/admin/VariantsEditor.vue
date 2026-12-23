<script setup lang="ts">
/**
 * #118: sizes or colours of a product, each with its own stock (BR16).
 * Every change is saved right away; the parent reloads the product list
 * (its stock becomes the sum of the active variants).
 */
import { computed, reactive, ref, watch } from 'vue'

import { addVariant, updateVariant } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { ManagedProduct, ManagedVariant } from '@/api/types'
import { UiAlert, UiBadge, UiButton } from '@/components/ui'
import { formatPrice } from '@/utils/format'

const props = defineProps<{ product: ManagedProduct }>()
const emit = defineEmits<{ changed: [variants: ManagedVariant[]] }>()

interface Row {
  label: string
  stock: string
  priceDelta: string
}

const variants = ref<ManagedVariant[]>([])
/** What is typed in each row, by variant id. */
const rows = reactive<Record<number, Row>>({})
const busy = ref<number | 'new' | null>(null)
const error = ref<string | null>(null)
const added = reactive<Row>({ label: '', stock: '', priceDelta: '' })

function toRow(v: ManagedVariant): Row {
  return { label: v.label, stock: String(v.stock), priceDelta: String(v.priceDelta) }
}

function show(list: ManagedVariant[]): void {
  variants.value = [...list].sort((a, b) => a.id - b.id)
  for (const v of variants.value) rows[v.id] = toRow(v)
}
watch(
  () => props.product.variants,
  (list) => show(list ?? []),
  { immediate: true },
)

const totalStock = computed(() =>
  variants.value.filter((v) => v.isActive).reduce((sum, v) => sum + v.stock, 0),
)

/** Reads a row: the problem to show, or the values to send. */
function parse(
  row: Row,
): { problem: string } | { label: string; stock: number; priceDelta: number } {
  const label = row.label.trim()
  if (!label) return { problem: 'Indique la taille ou la couleur (ex. « M », « Noir »).' }
  if (label.length > 60) return { problem: 'Le nom de la variante fait au plus 60 caractères.' }
  const stock = Number(row.stock.trim())
  if (row.stock.trim() === '' || !Number.isInteger(stock) || stock < 0) {
    return { problem: 'Le stock doit être un entier positif.' }
  }
  const delta = row.priceDelta.trim() === '' ? 0 : Number(row.priceDelta.trim().replace(',', '.'))
  if (!Number.isFinite(delta) || Math.round(delta * 100) !== delta * 100) {
    return { problem: 'L’écart de prix est un nombre avec au plus 2 décimales.' }
  }
  if (Math.round((props.product.price + delta) * 100) < 0) {
    return { problem: 'Une variante ne peut pas coûter moins de 0 €.' }
  }
  return { label, stock, priceDelta: delta }
}

function isDirty(v: ManagedVariant): boolean {
  const row = rows[v.id]
  if (!row) return false
  const current = toRow(v)
  return (
    row.label.trim() !== current.label ||
    row.stock.trim() !== current.stock ||
    Number(row.priceDelta.replace(',', '.') || 0) !== v.priceDelta
  )
}

async function run(id: number | 'new', call: () => Promise<ManagedVariant[]>): Promise<boolean> {
  busy.value = id
  error.value = null
  try {
    const list = await call()
    show(list)
    emit('changed', list)
    return true
  } catch (e) {
    error.value =
      e instanceof ApiError && [0, 400, 409].includes(e.status)
        ? e.message
        : 'L’enregistrement de la variante a échoué.'
    return false
  } finally {
    busy.value = null
  }
}

async function add(): Promise<void> {
  const values = parse(added)
  if ('problem' in values) {
    error.value = values.problem
    return
  }
  if (await run('new', () => addVariant(props.product.id, values))) {
    Object.assign(added, { label: '', stock: '', priceDelta: '' })
  }
}

async function save(v: ManagedVariant): Promise<void> {
  const values = parse(rows[v.id]!)
  if ('problem' in values) {
    error.value = values.problem
    return
  }
  await run(v.id, () => updateVariant(props.product.id, v.id, values))
}

function toggle(v: ManagedVariant): Promise<boolean> {
  return run(v.id, () => updateVariant(props.product.id, v.id, { isActive: !v.isActive }))
}

function priceOf(row: Row | undefined): string {
  const delta = Number((row?.priceDelta ?? '').replace(',', '.') || 0)
  return Number.isFinite(delta) ? formatPrice(props.product.price + delta) : '—'
}
</script>

<template>
  <section class="bo-panel variants" aria-labelledby="variants-title">
    <header class="variants__head">
      <div>
        <h2 id="variants-title" class="bo-panel__title">Tailles et couleurs</h2>
        <p class="variants__lead">
          <template v-if="variants.some((v) => v.isActive)">
            Le client choisit une variante ; le stock du produit est la somme des variantes en vente
            ({{ totalStock }}).
          </template>
          <template v-else>
            Optionnel : ajoute des tailles (S, M, L…) ou des couleurs, chacune avec son stock.
          </template>
        </p>
      </div>
    </header>

    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>

    <table class="bo-table">
      <thead>
        <tr>
          <th scope="col">Variante</th>
          <th scope="col">Écart de prix (€)</th>
          <th scope="col">Prix</th>
          <th scope="col">Stock</th>
          <th scope="col">État</th>
          <th scope="col"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="v in variants" :key="v.id" :class="{ 'is-off': !v.isActive }">
          <td>
            <input
              v-model="rows[v.id]!.label"
              class="ui-control variants__input"
              :aria-label="`Nom de la variante ${v.label}`"
              maxlength="60"
            />
          </td>
          <td>
            <input
              v-model="rows[v.id]!.priceDelta"
              class="ui-control variants__input variants__input--num"
              :aria-label="`Écart de prix de ${v.label}`"
              inputmode="decimal"
            />
          </td>
          <td class="variants__price">{{ priceOf(rows[v.id]) }}</td>
          <td>
            <input
              v-model="rows[v.id]!.stock"
              class="ui-control variants__input variants__input--num"
              :aria-label="`Stock de ${v.label}`"
              inputmode="numeric"
            />
          </td>
          <td>
            <UiBadge :tone="v.isActive ? (v.stock === 0 ? 'warning' : 'success') : 'neutral'">
              {{ v.isActive ? (v.stock === 0 ? 'Épuisée' : 'En vente') : 'Retirée' }}
            </UiBadge>
          </td>
          <td>
            <div class="variants__actions">
              <UiButton size="sm" :disabled="!isDirty(v)" :loading="busy === v.id" @click="save(v)">
                Enregistrer
              </UiButton>
              <UiButton size="sm" variant="ghost" :disabled="busy !== null" @click="toggle(v)">
                {{ v.isActive ? 'Retirer' : 'Remettre en vente' }}
              </UiButton>
            </div>
          </td>
        </tr>
        <tr class="variants__new">
          <td>
            <input
              v-model="added.label"
              name="variantLabel"
              class="ui-control variants__input"
              placeholder="ex. M, Noir"
              aria-label="Nouvelle variante"
              maxlength="60"
              @keydown.enter.prevent="add"
            />
          </td>
          <td>
            <input
              v-model="added.priceDelta"
              name="variantPriceDelta"
              class="ui-control variants__input variants__input--num"
              placeholder="0"
              aria-label="Écart de prix de la nouvelle variante"
              inputmode="decimal"
            />
          </td>
          <td class="variants__price">{{ priceOf(added) }}</td>
          <td>
            <input
              v-model="added.stock"
              name="variantStock"
              class="ui-control variants__input variants__input--num"
              placeholder="0"
              aria-label="Stock de la nouvelle variante"
              inputmode="numeric"
              @keydown.enter.prevent="add"
            />
          </td>
          <td />
          <td>
            <div class="variants__actions">
              <UiButton size="sm" variant="secondary" :loading="busy === 'new'" @click="add">
                + Ajouter
              </UiButton>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.variants {
  margin-top: var(--space-4);
}

.variants__lead {
  margin: 0;
  padding: 0 20px 12px;
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.variants__input {
  min-height: 38px;
  min-width: 90px;
  padding: 0 10px;
}

.variants__input--num {
  width: 90px;
  min-width: 0;
}

.variants__price {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.variants__actions {
  display: flex;
  gap: var(--space-2);
  justify-content: flex-end;
}

.is-off td {
  opacity: 0.6;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
