<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import { ApiError } from '@/api/http'
import { cancelOrder, fetchMyOrders } from '@/api/orders'
import type { Order } from '@/api/types'
import { formatDate, formatPrice } from '@/utils/format'
import { STATUS_LABELS } from '@/utils/orderStatus'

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
</script>

<template>
  <section>
    <h1>Mes commandes</h1>

    <p v-if="placedIds.length === 1" role="status" class="success">
      Merci ! Votre commande n° {{ placedIds[0] }} est confirmée.
    </p>
    <p v-else-if="placedIds.length > 1" role="status" class="success">
      Merci ! Vos commandes n° {{ placedIds.join(', ') }} sont confirmées : une par association.
    </p>

    <p v-if="cancelError" role="alert" class="state state--error">{{ cancelError }}</p>

    <p v-if="loading" role="status" class="state">Chargement de vos commandes…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">Réessayer</button>
    </div>

    <div v-else-if="orders.length === 0" class="state">
      <p>Vous n’avez pas encore passé de commande.</p>
      <RouterLink :to="{ name: 'catalog' }" class="button">Voir le catalogue</RouterLink>
    </div>

    <ul v-else class="orders">
      <li
        v-for="order in orders"
        :key="order.id"
        class="order"
        :class="{ 'order--new': placedIds.includes(order.id) }"
      >
        <header class="order__header">
          <h2>Commande n° {{ order.id }}</h2>
          <span class="order__status" :class="`order__status--${order.status.toLowerCase()}`">
            {{ STATUS_LABELS[order.status] }}
          </span>
        </header>
        <p class="order__date">{{ order.association.name }} · {{ formatDate(order.createdAt) }}</p>
        <p v-if="order.association.pickupLocation" class="order__pickup">
          Retrait : {{ order.association.pickupLocation }}
        </p>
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
            <span class="timeline__label">{{ step.label }}</span>
            <span v-if="step.date" class="timeline__date">{{ formatDate(step.date) }}</span>
          </li>
        </ol>
        <ul class="order__items">
          <li v-for="item in order.items" :key="item.productId">
            <span>{{ item.quantity }} × {{ item.name }}</span>
            <span>{{ formatPrice(item.unitPrice * item.quantity) }}</span>
          </li>
        </ul>
        <p class="order__total">
          Total <strong>{{ formatPrice(order.totalAmount) }}</strong>
        </p>
        <button
          v-if="order.status === 'CONFIRMED'"
          type="button"
          class="button button--ghost order__cancel"
          :disabled="cancellingId === order.id"
          @click="cancel(order)"
        >
          {{ confirmingId === order.id ? 'Confirmer l’annulation' : 'Annuler la commande' }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.success {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius);
  background: var(--color-success-soft);
  color: var(--color-success);
  font-weight: 600;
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

.orders {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.order {
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.order--new {
  border-color: var(--color-success);
}

.order__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
}

.order__header h2 {
  font-size: 1.1rem;
  margin: 0;
}

.order__status {
  padding: var(--space-1) var(--space-2);
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.order__status--confirmed {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.order__status--ready {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.order__status--picked_up {
  background: var(--color-surface-muted);
  color: var(--color-muted);
}

.order__status--cancelled {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.order__date {
  margin: var(--space-1) 0 var(--space-3);
  color: var(--color-muted);
  font-size: 0.9rem;
}

.timeline {
  display: flex;
  gap: var(--space-2);
  margin: 0 0 var(--space-3);
  padding: 0;
  list-style: none;
}

.timeline__step {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding-top: var(--space-2);
  border-top: 3px solid var(--color-border);
  color: var(--color-muted);
  font-size: 0.85rem;
}

.timeline__step--done {
  border-top-color: var(--color-primary);
  color: var(--color-text);
}

.timeline__label {
  font-weight: 600;
}

.timeline__date {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.order__cancelled {
  margin: 0 0 var(--space-3);
  color: var(--color-danger);
  font-size: 0.9rem;
}

.order__cancel {
  margin-top: var(--space-3);
}

.order__pickup {
  margin: 0 0 var(--space-2);
  color: var(--color-muted);
  font-size: 0.85rem;
}

.order__items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.order__items li {
  display: flex;
  justify-content: space-between;
  padding: var(--space-1) 0;
}

.order__total {
  display: flex;
  justify-content: space-between;
  margin: var(--space-3) 0 0;
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
}
</style>
