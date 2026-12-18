<script setup lang="ts">
import { storeToRefs } from 'pinia'

import { maxQuantity, useCartStore } from '@/stores/cart'
import { formatPrice } from '@/utils/format'

const cart = useCartStore()
const { items, count, total, isEmpty } = storeToRefs(cart)

function onQuantityChange(productId: number, event: Event): void {
  const input = event.target as HTMLInputElement
  cart.setQuantity(productId, Number(input.value))
  // Show the value kept by the store (it may have been capped by the stock)
  const kept = cart.quantityOf(productId)
  if (kept > 0) input.value = String(kept)
}
</script>

<template>
  <section>
    <h1>Panier</h1>

    <div v-if="isEmpty" class="state">
      <p>Votre panier est vide.</p>
      <RouterLink :to="{ name: 'catalog' }" class="button">Voir le catalogue</RouterLink>
    </div>

    <div v-else class="cart">
      <ul class="lines">
        <li v-for="item in items" :key="item.productId" class="line">
          <RouterLink :to="{ name: 'product', params: { id: item.productId } }" class="line__name">
            {{ item.name }}
          </RouterLink>
          <span class="line__unit">{{ formatPrice(item.price) }}</span>
          <input
            type="number"
            class="line__quantity"
            min="1"
            :max="maxQuantity(item)"
            :value="item.quantity"
            :aria-label="`Quantité de ${item.name}`"
            @change="onQuantityChange(item.productId, $event)"
          />
          <span class="line__total">{{ formatPrice(item.price * item.quantity) }}</span>
          <button
            type="button"
            class="button button--ghost"
            :aria-label="`Retirer ${item.name} du panier`"
            @click="cart.remove(item.productId)"
          >
            Retirer
          </button>
        </li>
      </ul>

      <aside class="summary">
        <p class="summary__count">{{ count }} article{{ count > 1 ? 's' : '' }}</p>
        <p class="summary__total">
          Total <strong>{{ formatPrice(total) }}</strong>
        </p>
        <p class="summary__note">Les prix et le stock sont vérifiés au moment de la commande.</p>
        <RouterLink :to="{ name: 'checkout' }" class="button">Passer la commande</RouterLink>
        <button type="button" class="button button--ghost" @click="cart.clear()">
          Vider le panier
        </button>
      </aside>
    </div>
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

.cart {
  display: grid;
  gap: var(--space-5);
  align-items: start;
}

@media (min-width: 900px) {
  .cart {
    grid-template-columns: 1fr 280px;
  }
}

.lines {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.line {
  display: grid;
  grid-template-columns: 1fr auto 5rem auto auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
}

.line + .line {
  border-top: 1px solid var(--color-border);
}

.line__name {
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
}

.line__unit {
  color: var(--color-muted);
}

.line__quantity {
  width: 100%;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  font: inherit;
}

.line__total {
  font-weight: 700;
  min-width: 6rem;
  text-align: right;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.summary p {
  margin: 0;
}

.summary__count,
.summary__note {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.summary__total {
  display: flex;
  justify-content: space-between;
  font-size: 1.2rem;
}
</style>
