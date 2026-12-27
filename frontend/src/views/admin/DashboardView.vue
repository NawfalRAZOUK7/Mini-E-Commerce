<script setup lang="ts">
/**
 * Dashboard of the back office: the admin sees every association (#92), a
 * manager only theirs (#84). The API computes the numbers (GET /api/stats).
 */
import { computed, ref, watch } from 'vue'

import { ApiError } from '@/api/http'
import { fetchStats, STATS_PERIODS, type Stats, type StatsPeriod } from '@/api/stats'
import type { OrderStatus } from '@/api/types'
import RevenueChart from '@/components/stats/RevenueChart.vue'
import { UiButton, UiChip } from '@/components/ui'
import { formatPrice } from '@/utils/format'
import { STATUS_LABELS } from '@/utils/orderStatus'

const props = defineProps<{
  /** /manager/dashboard: the numbers of my association only (the API filters them). */
  managerPage?: boolean
}>()

const PERIOD_LABELS: Record<StatsPeriod, string> = {
  7: '7 jours',
  30: '30 jours',
  90: '3 mois',
  365: '1 an',
}
const STATUSES: OrderStatus[] = ['CONFIRMED', 'READY', 'PICKED_UP', 'CANCELLED']

const days = ref<StatsPeriod>(30)
const stats = ref<Stats | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    stats.value = await fetchStats(days.value)
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0
        ? e.message
        : 'Le tableau de bord n’a pas pu être chargé.'
  } finally {
    loading.value = false
  }
}
watch(days, load, { immediate: true })

const ordersPage = computed(() => (props.managerPage ? 'manager-orders' : 'admin-orders'))
const productsPage = computed(() => (props.managerPage ? 'manager-products' : 'admin-products'))
/** Share of each association in the revenue of the period, for the bars of the table. */
const best = computed(() => Math.max(...(stats.value?.associations ?? []).map((a) => a.revenue), 0))
</script>

<template>
  <section class="bo-page">
    <header class="bo-head">
      <div>
        <h1 class="bo-title">Tableau de <span class="serif">bord</span></h1>
        <p class="bo-lead">
          {{
            managerPage
              ? 'Les ventes de ton association : les commandes annulées sont remboursées, elles ne comptent pas.'
              : 'Les ventes de toutes les associations : les commandes annulées sont remboursées, elles ne comptent pas.'
          }}
        </p>
      </div>
    </header>

    <div class="bo-filters" role="group" aria-label="Période">
      <UiChip
        v-for="period in STATS_PERIODS"
        :key="period"
        :selected="days === period"
        @update:selected="days = period"
      >
        {{ PERIOD_LABELS[period] }}
      </UiChip>
    </div>

    <p v-if="loading && !stats" role="status" class="bo-state">Chargement du tableau de bord…</p>
    <div v-else-if="error" role="alert" class="bo-state bo-state--error">
      <p>{{ error }}</p>
      <UiButton variant="secondary" @click="load">Réessayer</UiButton>
    </div>

    <template v-else-if="stats">
      <dl class="bo-stats" :aria-busy="loading">
        <div class="bo-stat bo-stat--brand">
          <dt>Chiffre d’affaires</dt>
          <dd>{{ formatPrice(stats.revenue) }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Commandes</dt>
          <dd>{{ stats.orders }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Panier moyen</dt>
          <dd>{{ formatPrice(stats.averageBasket) }}</dd>
        </div>
        <div class="bo-stat">
          <dt>Clients</dt>
          <dd>{{ stats.customers }}</dd>
        </div>
        <div class="bo-stat" :class="{ 'bo-stat--danger': stats.lowStock > 0 }">
          <dt>
            <RouterLink :to="{ name: productsPage }">Stock faible (≤ 5)</RouterLink>
          </dt>
          <dd>{{ stats.lowStock }}</dd>
        </div>
      </dl>

      <section class="bo-panel" aria-labelledby="revenue-title">
        <h2 id="revenue-title" class="bo-panel__title">Chiffre d’affaires par jour</h2>
        <div class="body">
          <p v-if="stats.orders === 0" class="bo-muted">Aucune commande sur cette période.</p>
          <RevenueChart v-else :daily="stats.daily" />
        </div>
      </section>

      <div class="columns">
        <section class="bo-panel" aria-labelledby="status-title">
          <h2 id="status-title" class="bo-panel__title">Commandes par statut</h2>
          <div class="body">
            <dl class="statuses">
              <div v-for="status in STATUSES" :key="status">
                <dt>{{ STATUS_LABELS[status] }}</dt>
                <dd>{{ stats.byStatus[status] }}</dd>
              </div>
            </dl>
            <RouterLink :to="{ name: ordersPage }" class="more">Voir les commandes</RouterLink>
          </div>
        </section>

        <section class="bo-panel" aria-labelledby="top-title">
          <h2 id="top-title" class="bo-panel__title">Produits les plus vendus</h2>
          <p v-if="stats.topProducts.length === 0" class="bo-muted body">
            Rien de vendu sur cette période.
          </p>
          <table v-else class="bo-table">
            <thead>
              <tr>
                <th scope="col">Produit</th>
                <th scope="col" class="num">Vendus</th>
                <th scope="col" class="num">Montant</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="product in stats.topProducts" :key="product.productId">
                <td class="strong">{{ product.name }}</td>
                <td class="num">{{ product.quantity }}</td>
                <td class="num">{{ formatPrice(product.revenue) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <section v-if="stats.associations" class="bo-panel" aria-labelledby="associations-title">
        <h2 id="associations-title" class="bo-panel__title">Par association</h2>
        <table class="bo-table">
          <thead>
            <tr>
              <th scope="col">Association</th>
              <th scope="col" class="num">Commandes</th>
              <th scope="col" class="num">Chiffre d’affaires</th>
              <th scope="col"><span class="sr-only">Part</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="association in stats.associations" :key="association.id">
              <td class="strong">{{ association.name }}</td>
              <td class="num">{{ association.orders }}</td>
              <td class="num">{{ formatPrice(association.revenue) }}</td>
              <td class="share" aria-hidden="true">
                <span
                  class="share__bar"
                  :style="{ width: best ? `${(association.revenue / best) * 100}%` : '0' }"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </section>
</template>

<style scoped>
.body {
  margin: 0;
  padding: 8px 20px 20px;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: var(--space-5);
}

.statuses {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
  margin: 0 0 var(--space-4);
}

.statuses dt {
  color: var(--color-muted);
  font-size: var(--text-sm);
}

.statuses dd {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
}

.more,
.bo-stat dt a {
  color: var(--color-primary);
  font-weight: 600;
}

.share {
  width: 30%;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.share__bar {
  display: block;
  height: 8px;
  border-radius: 0 4px 4px 0;
  background: var(--color-primary);
}
</style>
