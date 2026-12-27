<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import { ApiError } from '@/api/http'
import { cancelOrder, fetchInvoice, fetchMyOrders } from '@/api/orders'
import type { Order, OrderStatus, ProductEvent } from '@/api/types'
import PickupQr from '@/components/orders/PickupQr.vue'
import ProductArt from '@/components/ProductArt.vue'
import { UiBadge, UiButton, UiChip } from '@/components/ui'
import { formatEventDate } from '@/utils/event'
import { formatDate, formatPrice } from '@/utils/format'
import { STATUS_LABELS } from '@/utils/orderStatus'
import { invoiceFilename, saveFile } from '@/utils/download'
import { brandLabel } from '@/utils/payment'
import { ART_TINTS, productArtKind } from '@/utils/productArt'
import { withVariant } from '@/utils/variant'

const route = useRoute()
/** Set by the checkout page right after ordering: one id per association ("12,13"). */
const placedIds = computed(() =>
  String(route.query.placed ?? '')
    .split(',')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0),
)

const orders = ref<Order[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    orders.value = await fetchMyOrders()
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger vos commandes.'
  } finally {
    loading.value = false
  }
}

/** The steps of the timeline, with their date once reached (BR14). */
function timeline(order: Order): { label: string; date: string | null }[] {
  return [
    { label: 'Confirmée', date: order.createdAt },
    { label: 'Prête', date: order.readyAt },
    { label: 'Retirée', date: order.pickedUpAt },
  ]
}

/** Tabs: every order, the ones still to collect, the collected ones, the cancelled ones. */
type Filter = 'ALL' | 'ONGOING' | 'PICKED_UP' | 'CANCELLED'
const FILTERS: { value: Filter; label: string; statuses: OrderStatus[] }[] = [
  { value: 'ALL', label: 'Toutes', statuses: ['CONFIRMED', 'READY', 'PICKED_UP', 'CANCELLED'] },
  { value: 'ONGOING', label: 'En cours', statuses: ['CONFIRMED', 'READY'] },
  { value: 'PICKED_UP', label: 'Retirées', statuses: ['PICKED_UP'] },
  { value: 'CANCELLED', label: 'Annulées', statuses: ['CANCELLED'] },
]
const filter = ref<Filter>('ALL')
const shown = computed(() => {
  const statuses = FILTERS.find((f) => f.value === filter.value)!.statuses
  return orders.value.filter((order) => statuses.includes(order.status))
})

/** Colour of the status badge. */
const STATUS_TONES: Record<OrderStatus, 'brand' | 'success' | 'neutral' | 'danger'> = {
  CONFIRMED: 'brand',
  READY: 'success',
  PICKED_UP: 'neutral',
  CANCELLED: 'danger',
}

/** At most this many product thumbnails per order. */
const THUMBNAILS = 4

/** Order whose invoice is being downloaded. */
const downloadingId = ref<number | null>(null)

async function downloadInvoice(order: Order): Promise<void> {
  downloadingId.value = order.id
  cancelError.value = null
  try {
    saveFile(await fetchInvoice(order.id), invoiceFilename(order))
  } catch (e) {
    cancelError.value =
      e instanceof ApiError && e.status === 0
        ? e.message
        : 'La facture n’a pas pu être téléchargée.'
  } finally {
    downloadingId.value = null
  }
}

/** Order waiting for a second click on "Confirmer l’annulation". */
const confirmingId = ref<number | null>(null)
const cancellingId = ref<number | null>(null)
const cancelError = ref<string | null>(null)

async function cancel(order: Order): Promise<void> {
  if (confirmingId.value !== order.id) {
    confirmingId.value = order.id
    return
  }
  cancellingId.value = order.id
  cancelError.value = null
  try {
    const updated = await cancelOrder(order.id)
    orders.value = orders.value.map((o) => (o.id === updated.id ? updated : o))
  } catch (e) {
    cancelError.value =
      e instanceof ApiError && (e.status === 409 || e.status === 0)
        ? e.message
        : 'L’annulation a échoué. Réessayez.'
  } finally {
    confirmingId.value = null
    cancellingId.value = null
  }
}

onMounted(load)

/** #123: an order of tickets only shows its ticket; the event of the first one. */
function ticketEvent(order: Order): ProductEvent | null {
  const events = order.items.map((item) => item.event ?? null)
  return events.every((event) => event !== null) ? events[0]! : null
}
</script>

<template>
  <section class="page">
    <p v-if="placedIds.length === 1" role="status" class="success">
      Merci ! Votre commande n° {{ placedIds[0] }} est confirmée.
    </p>
    <p v-else-if="placedIds.length > 1" role="status" class="success">
      Merci ! Vos commandes n° {{ placedIds.join(', ') }} sont confirmées : une par association.
    </p>

    <h1 class="title">Mes <span class="serif">commandes</span></h1>

    <p v-if="cancelError" role="alert" class="alert">{{ cancelError }}</p>

    <p v-if="loading" role="status" class="state">Chargement de vos commandes…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <div v-else-if="orders.length === 0" class="state">
      <p>Vous n’avez pas encore passé de commande.</p>
      <UiButton :to="{ name: 'catalog' }">Voir le catalogue</UiButton>
    </div>

    <template v-else>
      <div class="filters" role="group" aria-label="Filtrer les commandes">
        <UiChip
          v-for="option in FILTERS"
          :key="option.value"
          :selected="filter === option.value"
          @update:selected="filter = option.value"
        >
          {{ option.label }}
        </UiChip>
      </div>

      <p v-if="shown.length === 0" class="state">Aucune commande dans cette catégorie.</p>

      <ul v-else class="orders">
        <li
          v-for="order in shown"
          :key="order.id"
          class="order"
          :class="{ 'order--new': placedIds.includes(order.id) }"
        >
          <header class="order__header">
            <h2 class="order__title">Commande n° {{ order.id }}</h2>
            <UiBadge :tone="STATUS_TONES[order.status]">{{ STATUS_LABELS[order.status] }}</UiBadge>
            <span class="order__date">{{ formatDate(order.createdAt) }}</span>
          </header>
          <p class="order__meta">
            {{ order.association.name }}
            <template v-if="order.association.pickupLocation">
              · Retrait : {{ order.association.pickupLocation }}
            </template>
          </p>

          <p v-if="order.payment" class="order__payment">
            <template v-if="order.payment.status === 'REFUNDED'">
              Remboursée le {{ formatDate(order.payment.refundedAt ?? order.createdAt) }}
            </template>
            <template v-else>Payée par carte {{ brandLabel(order.payment.brand) }}</template>
            · réf. {{ order.payment.reference }}
          </p>

          <div class="order__content">
            <div class="thumbs" aria-hidden="true">
              <div
                v-for="item in order.items.slice(0, THUMBNAILS)"
                :key="`${item.productId}:${item.variantId ?? ''}`"
                class="thumb"
                :style="{ background: ART_TINTS[productArtKind(item.name)] }"
              >
                <div class="thumb__art"><ProductArt :kind="productArtKind(item.name)" /></div>
              </div>
            </div>
            <span class="order__total">{{ formatPrice(order.totalAmount) }}</span>
          </div>

          <ul class="order__items">
            <li v-for="item in order.items" :key="`${item.productId}:${item.variantId ?? ''}`">
              <span>
                {{ item.quantity }} × {{ withVariant(item.name, item.variantLabel) }}
                <!-- #123: the event of a ticket -->
                <span v-if="item.event" class="order__event">
                  {{ formatEventDate(item.event.startsAt) }} · {{ item.event.place }}
                </span>
              </span>
              <span>{{ formatPrice(item.unitPrice * item.quantity) }}</span>
            </li>
          </ul>

          <PickupQr
            v-if="order.status === 'READY' && order.pickupCode"
            :code="order.pickupCode"
            :place="order.association.pickupLocation"
            :event="ticketEvent(order)"
          />

          <p v-if="order.status === 'CANCELLED'" class="order__cancelled">
            Annulée le {{ formatDate(order.cancelledAt ?? order.createdAt) }}
          </p>
          <ol v-else class="timeline" aria-label="Suivi de la commande">
            <li
              v-for="step in timeline(order)"
              :key="step.label"
              class="timeline__step"
              :class="{ 'timeline__step--done': step.date }"
            >
              <span class="timeline__bar" aria-hidden="true" />
              <span class="timeline__label">{{ step.label }}</span>
              <span v-if="step.date" class="timeline__date">{{ formatDate(step.date) }}</span>
            </li>
          </ol>

          <div class="order__actions">
            <UiButton
              variant="ghost"
              class="order__invoice"
              :loading="downloadingId === order.id"
              :aria-label="`Télécharger la facture de la commande n° ${order.id}`"
              @click="downloadInvoice(order)"
            >
              Facture PDF
            </UiButton>
            <UiButton
              v-if="order.status === 'CONFIRMED'"
              variant="secondary"
              class="order__cancel"
              :class="{ 'order__cancel--confirm': confirmingId === order.id }"
              :loading="cancellingId === order.id"
              @click="cancel(order)"
            >
              {{ confirmingId === order.id ? 'Confirmer l’annulation' : 'Annuler la commande' }}
            </UiButton>
          </div>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.page {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) 0 var(--space-7);
}

.success {
  margin: 0 0 28px;
  padding: 16px 20px;
  border-radius: 18px;
  background: var(--color-success-soft);
  color: var(--color-success);
  font-weight: 600;
}

.title {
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

.alert {
  margin: var(--space-4) 0 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-danger-soft);
  color: var(--color-danger);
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

.filters {
  margin: 28px 0 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.orders {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 16px;
}

.order {
  padding: 24px 26px;
  border-radius: 26px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.order--new {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-soft);
}

.order__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.order__title {
  margin: 0;
  font-size: 1.375rem;
}

.order__date {
  margin-left: auto;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.order__meta {
  margin: 6px 0 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.order__payment {
  margin: 4px 0 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.order__content {
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.thumb {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 14px;
}

.thumb__art {
  position: absolute;
  inset: 16%;
}

.order__total {
  margin-left: auto;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.375rem;
}

.order__items {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.order__items li {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 2px 0;
}

.order__event {
  display: block;
  color: var(--color-text);
  font-weight: 600;
}

.order__cancelled {
  margin: 16px 0 0;
  color: var(--color-danger);
  font-size: var(--text-sm);
  font-weight: 600;
}

.timeline {
  list-style: none;
  margin: 18px 0 0;
  padding: 0;
  display: flex;
  gap: 8px;
}

.timeline__step {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-muted);
}

.timeline__bar {
  height: 6px;
  border-radius: 99px;
  background: var(--color-surface-muted);
}

.timeline__step--done {
  color: var(--color-text);
}

.timeline__step--done .timeline__bar {
  background: var(--color-primary);
}

.timeline__date {
  font-weight: 400;
  color: var(--color-muted);
}

.order__actions {
  margin-top: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.order__cancel--confirm {
  color: var(--color-danger);
  border-color: var(--color-danger);
}
</style>
