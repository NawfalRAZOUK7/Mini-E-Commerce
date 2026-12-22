<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { fetchAllOrders, updateOrderStatus } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminOrder, OrderStatus } from '@/api/types'
import UiChip from '@/components/ui/UiChip.vue'
import { formatDate, formatPrice } from '@/utils/format'
import { nextStaffStep, STATUS_LABELS } from '@/utils/orderStatus'

/**
 * Orders of the back office, shared by two pages:
 * - admin (/admin/orders): the orders of every association;
 * - manager (/manager/orders): the orders of their association only (the API filters them).
 */
const props = defineProps<{
  /** The manager page: no association column, the association name in the title. */
  managerPage?: boolean
}>()

const orders = ref<AdminOrder[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

/** Every order that was not cancelled counts in the revenue. */
const confirmed = computed(() => orders.value.filter((order) => order.status !== 'CANCELLED'))
// Sum in cents to avoid floating-point errors
const revenue = computed(
  () => confirmed.value.reduce((sum, order) => sum + Math.round(order.totalAmount * 100), 0) / 100,
)

/** Tabs: every order, or the ones waiting for the association. */
type Filter = 'ALL' | Extract<OrderStatus, 'CONFIRMED' | 'READY'>
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'CONFIRMED', label: 'À préparer' },
  { value: 'READY', label: 'À retirer' },
]
const filter = ref<Filter>('ALL')

function countOf(value: Filter): number {
  return value === 'ALL'
    ? orders.value.length
    : orders.value.filter((order) => order.status === value).length
}

const shown = computed(() =>
  filter.value === 'ALL'
    ? orders.value
    : orders.value.filter((order) => order.status === filter.value),
)

const title = computed(() =>
  props.managerPage
    ? `Commandes de ${orders.value[0]?.association.name ?? 'mon association'}`
    : 'Toutes les commandes',
)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    orders.value = await fetchAllOrders()
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger les commandes.'
  } finally {
    loading.value = false
  }
}

const updatingId = ref<number | null>(null)
const actionError = ref<string | null>(null)

/** Moves an order to its next step (BR14) and updates the row. */
async function advance(order: AdminOrder): Promise<void> {
  const step = nextStaffStep(order.status)
  if (!step) return
  updatingId.value = order.id
  actionError.value = null
  try {
    const updated = await updateOrderStatus(order.id, step.status)
    Object.assign(order, {
      status: updated.status,
      readyAt: updated.readyAt,
      pickedUpAt: updated.pickedUpAt,
    })
  } catch (e) {
    actionError.value =
      e instanceof ApiError && (e.status === 409 || e.status === 0)
        ? e.message
        : 'Le statut n’a pas pu être changé.'
  } finally {
    updatingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <section>
    <h1>{{ title }}</h1>

    <p v-if="loading" role="status" class="state">Chargement des commandes…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">Réessayer</button>
    </div>

    <p v-else-if="orders.length === 0" class="state">Aucune commande pour le moment.</p>

    <template v-else>
      <p v-if="actionError" role="alert" class="state state--error">{{ actionError }}</p>
      <dl class="stats">
        <div>
          <dt>Commandes confirmées</dt>
          <dd>{{ confirmed.length }}</dd>
        </div>
        <div>
          <dt>Chiffre d’affaires</dt>
          <dd>{{ formatPrice(revenue) }}</dd>
        </div>
      </dl>

      <div class="filters" role="group" aria-label="Filtrer les commandes">
        <UiChip
          v-for="option in FILTERS"
          :key="option.value"
          :selected="filter === option.value"
          @update:selected="filter = option.value"
        >
          {{ option.label }} ({{ countOf(option.value) }})
        </UiChip>
      </div>

      <p v-if="shown.length === 0" class="state">Aucune commande dans cette catégorie.</p>

      <table v-else class="table">
        <thead>
          <tr>
            <th scope="col">N°</th>
            <th scope="col">Date</th>
            <th scope="col">Client</th>
            <th v-if="!managerPage" scope="col">Association</th>
            <th scope="col">Articles</th>
            <th scope="col">Statut</th>
            <th scope="col" class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in shown" :key="order.id">
            <td>{{ order.id }}</td>
            <td>{{ formatDate(order.createdAt) }}</td>
            <td>
              {{ order.customer.firstName }} {{ order.customer.lastName }}
              <span class="muted">{{ order.customer.email }}</span>
            </td>
            <td v-if="!managerPage">{{ order.association.name }}</td>
            <td>
              <span v-for="item in order.items" :key="item.productId" class="item">
                {{ item.quantity }} × {{ item.name }}
              </span>
            </td>
            <td>
              {{ STATUS_LABELS[order.status] }}
              <button
                v-if="nextStaffStep(order.status)"
                type="button"
                class="button button--ghost step"
                :disabled="updatingId === order.id"
                @click="advance(order)"
              >
                {{ nextStaffStep(order.status)?.label }}
              </button>
            </td>
            <td class="num">{{ formatPrice(order.totalAmount) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<style scoped>
.step {
  margin-left: var(--space-2);
  padding: var(--space-1) var(--space-2);
  font-size: 0.8rem;
}

.state {
  padding: var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius);
}

.state--error {
  color: var(--color-danger);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.stats {
  display: flex;
  gap: var(--space-4);
  margin: 0 0 var(--space-4);
}

.stats div {
  padding: var(--space-3) var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.stats dt {
  color: var(--color-muted);
  font-size: 0.85rem;
}

.stats dd {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 700;
}

.table {
  width: 100%;
  border-collapse: collapse;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.table th,
.table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: top;
}

.table .num {
  text-align: right;
}

.muted,
.item {
  display: block;
}

.muted {
  color: var(--color-muted);
  font-size: 0.85rem;
}
</style>
