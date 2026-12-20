<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import { ApiError } from '@/api/http'
import { fetchMyOrders } from '@/api/orders'
import type { Order, OrderStatus } from '@/api/types'
import { formatDate, formatPrice } from '@/utils/format'

const STATUS_LABELS: Record<OrderStatus, string> = {
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
}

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
        <ul class="order__items">
          <li v-for="item in order.items" :key="item.productId">
            <span>{{ item.quantity }} × {{ item.name }}</span>
            <span>{{ formatPrice(item.unitPrice * item.quantity) }}</span>
          </li>
        </ul>
        <p class="order__total">
          Total <strong>{{ formatPrice(order.totalAmount) }}</strong>
        </p>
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

.order__status--cancelled {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.order__date {
  margin: var(--space-1) 0 var(--space-3);
  color: var(--color-muted);
  font-size: 0.9rem;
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
