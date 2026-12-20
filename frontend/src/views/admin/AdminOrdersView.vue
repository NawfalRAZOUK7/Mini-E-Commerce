<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { fetchAllOrders } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminOrder, OrderStatus } from '@/api/types'
import { formatDate, formatPrice } from '@/utils/format'

const STATUS_LABELS: Record<OrderStatus, string> = {
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
}

const orders = ref<AdminOrder[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const confirmed = computed(() => orders.value.filter((order) => order.status === 'CONFIRMED'))
// Sum in cents to avoid floating-point errors
const revenue = computed(
  () => confirmed.value.reduce((sum, order) => sum + Math.round(order.totalAmount * 100), 0) / 100,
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

onMounted(load)
</script>

<template>
  <section>
    <h1>Toutes les commandes</h1>

    <p v-if="loading" role="status" class="state">Chargement des commandes…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <button type="button" class="button" @click="load">Réessayer</button>
    </div>

    <p v-else-if="orders.length === 0" class="state">Aucune commande pour le moment.</p>

    <template v-else>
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

      <table class="table">
        <thead>
          <tr>
            <th scope="col">N°</th>
            <th scope="col">Date</th>
            <th scope="col">Client</th>
            <th scope="col">Association</th>
            <th scope="col">Articles</th>
            <th scope="col">Statut</th>
            <th scope="col" class="num">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>{{ order.id }}</td>
            <td>{{ formatDate(order.createdAt) }}</td>
            <td>
              {{ order.customer.firstName }} {{ order.customer.lastName }}
              <span class="muted">{{ order.customer.email }}</span>
            </td>
            <td>{{ order.association.name }}</td>
            <td>
              <span v-for="item in order.items" :key="item.productId" class="item">
                {{ item.quantity }} × {{ item.name }}
              </span>
            </td>
            <td>{{ STATUS_LABELS[order.status] }}</td>
            <td class="num">{{ formatPrice(order.totalAmount) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<style scoped>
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
