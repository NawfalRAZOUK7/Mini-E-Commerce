<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { fetchAllOrders, fetchOrdersCsv, updateOrderStatus } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminOrder, Order, OrderStatus } from '@/api/types'
import PickupDesk from '@/components/admin/PickupDesk.vue'
import { UiAlert, UiBadge, UiButton, UiChip } from '@/components/ui'
import { saveFile } from '@/utils/download'
import { formatDate, formatPrice } from '@/utils/format'
import { nextStaffStep, STATUS_LABELS } from '@/utils/orderStatus'
import { withVariant } from '@/utils/variant'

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

/** Title in two parts: the second one is drawn in the serif font. */
const title = computed(() =>
  props.managerPage
    ? { start: 'Commandes de', highlight: orders.value[0]?.association.name ?? 'mon association' }
    : { start: 'Toutes les', highlight: 'commandes' },
)

/** Colour of the status badge. */
const STATUS_TONES: Record<OrderStatus, 'brand' | 'success' | 'neutral' | 'danger'> = {
  CONFIRMED: 'brand',
  READY: 'success',
  PICKED_UP: 'neutral',
  CANCELLED: 'danger',
}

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

const exporting = ref(false)

/** #83: the orders shown here, as a file for a spreadsheet. */
async function exportCsv(): Promise<void> {
  exporting.value = true
  actionError.value = null
  try {
    const day = new Date().toISOString().slice(0, 10)
    saveFile(await fetchOrdersCsv(), `commandes-${day}.csv`)
  } catch (e) {
    actionError.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'L’export CSV a échoué.'
  } finally {
    exporting.value = false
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

/** #119: the desk stays once used, so its confirmation stays readable. */
const deskUsed = ref(false)

/** #119: an order handed over at the desk: same row, new status. */
function onPickedUp(updated: Order): void {
  deskUsed.value = true
  const order = orders.value.find((o) => o.id === updated.id)
  if (order) Object.assign(order, { status: updated.status, pickedUpAt: updated.pickedUpAt })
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
          Prépare les commandes, puis marque-les prêtes et retirées : le client suit chaque étape.
        </p>
      </div>
      <UiButton
        v-if="orders.length > 0"
        variant="secondary"
        size="lg"
        :loading="exporting"
        @click="exportCsv"
      >
        Exporter CSV
      </UiButton>
    </header>

    <p v-if="loading" role="status" class="bo-state">Chargement des commandes…</p>

    <div v-else-if="error" role="alert" class="bo-state bo-state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <p v-else-if="orders.length === 0" class="bo-state">Aucune commande pour le moment.</p>

    <template v-else>
      <UiAlert v-if="actionError" tone="danger">{{ actionError }}</UiAlert>

      <PickupDesk v-if="countOf('READY') > 0 || deskUsed" @picked-up="onPickedUp" />

      <dl class="bo-stats stats">
        <div class="bo-stat bo-stat--brand">
          <dt>À préparer</dt>
          <dd>{{ countOf('CONFIRMED') }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Commandes confirmées</dt>
          <dd>{{ confirmed.length }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Chiffre d’affaires</dt>
          <dd>{{ formatPrice(revenue) }}</dd>
        </div>
      </dl>

      <div class="bo-filters filters" role="group" aria-label="Filtrer les commandes">
        <UiChip
          v-for="option in FILTERS"
          :key="option.value"
          :selected="filter === option.value"
          @update:selected="filter = option.value"
        >
          {{ option.label }} ({{ countOf(option.value) }})
        </UiChip>
      </div>

      <p v-if="shown.length === 0" class="bo-state">Aucune commande dans cette catégorie.</p>

      <div v-else class="bo-panel">
        <table class="bo-table">
          <thead>
            <tr>
              <th scope="col">N°</th>
              <th scope="col">Date</th>
              <th scope="col">Client</th>
              <th v-if="!managerPage" scope="col">Association</th>
              <th scope="col">Articles</th>
              <th scope="col" class="num">Total</th>
              <th scope="col">Statut</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in shown" :key="order.id">
              <td class="strong">{{ order.id }}</td>
              <td class="bo-muted">{{ formatDate(order.createdAt) }}</td>
              <td>
                {{ order.customer.firstName }} {{ order.customer.lastName }}
                <span class="bo-muted block">{{ order.customer.email }}</span>
              </td>
              <td v-if="!managerPage">{{ order.association.name }}</td>
              <td class="bo-muted">
                <span
                  v-for="item in order.items"
                  :key="`${item.productId}:${item.variantId ?? ''}`"
                  class="block"
                >
                  {{ item.quantity }} × {{ withVariant(item.name, item.variantLabel) }}
                </span>
              </td>
              <td class="num strong">{{ formatPrice(order.totalAmount) }}</td>
              <td>
                <div class="status">
                  <UiBadge :tone="STATUS_TONES[order.status]">
                    {{ STATUS_LABELS[order.status] }}
                  </UiBadge>
                  <UiButton
                    v-if="nextStaffStep(order.status)"
                    size="sm"
                    variant="secondary"
                    class="step"
                    :loading="updatingId === order.id"
                    @click="advance(order)"
                  >
                    {{ nextStaffStep(order.status)?.label }}
                  </UiButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<style scoped>
.block {
  display: block;
}

.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}
</style>
