<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { placeOrder } from '@/api/orders'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { formatPrice } from '@/utils/format'

const cart = useCartStore()
const { items, total, isEmpty } = storeToRefs(cart)
const { user } = storeToRefs(useAuthStore())
const router = useRouter()

const submitting = ref(false)
const error = ref<string | null>(null)

async function submitOrder(): Promise<void> {
  error.value = null
  submitting.value = true
  try {
    const order = await placeOrder(cart.toOrderItems())
    cart.clear()
    await router.push({ name: 'orders', query: { placed: String(order.id) } })
  } catch (e) {
    if (e instanceof ApiError && (e.status === 409 || e.status === 404)) {
      // Stock changed or product removed since it was added: the cart must be adjusted
      error.value = `${e.message} Modifiez votre panier puis réessayez.`
    } else if (e instanceof ApiError && e.status === 0) {
      error.value = e.message
    } else {
      error.value = 'La commande n’a pas pu être passée. Réessayez.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section>
    <h1>Validation de la commande</h1>

    <div v-if="isEmpty" class="state">
      <p>Votre panier est vide : rien à commander.</p>
      <RouterLink :to="{ name: 'catalog' }" class="button">Voir le catalogue</RouterLink>
    </div>

    <div v-else class="checkout">
      <div class="recap">
        <h2>Récapitulatif</h2>
        <ul class="recap__lines">
          <li v-for="item in items" :key="item.productId">
            <span>{{ item.quantity }} × {{ item.name }}</span>
            <span>{{ formatPrice(item.price * item.quantity) }}</span>
          </li>
        </ul>
        <p class="recap__total">
          Total <strong>{{ formatPrice(total) }}</strong>
        </p>
        <RouterLink :to="{ name: 'cart' }">Modifier le panier</RouterLink>
      </div>

      <div class="payment">
        <h2>Paiement</h2>
        <p v-if="user">
          Commande au nom de {{ user.firstName }} {{ user.lastName }} ({{ user.email }}).
        </p>
        <p class="payment__notice">
          <strong>Paiement simulé :</strong> aucune carte n’est demandée et aucune somme n’est
          débitée. Le retrait se fait auprès de l’association.
        </p>

        <p v-if="error" role="alert" class="form__error">{{ error }}</p>

        <button type="button" class="button" :disabled="submitting" @click="submitOrder">
          {{ submitting ? 'Validation…' : `Confirmer la commande (${formatPrice(total)})` }}
        </button>
      </div>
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

.checkout {
  display: grid;
  gap: var(--space-5);
  align-items: start;
}

@media (min-width: 900px) {
  .checkout {
    grid-template-columns: 1fr 1fr;
  }
}

.recap,
.payment {
  padding: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.recap h2,
.payment h2 {
  font-size: 1.15rem;
}

.recap__lines {
  list-style: none;
  margin: 0 0 var(--space-3);
  padding: 0;
}

.recap__lines li {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
}

.recap__total {
  display: flex;
  justify-content: space-between;
  font-size: 1.2rem;
}

.payment {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.payment p {
  margin: 0;
}

.payment__notice {
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--color-background);
  color: var(--color-muted);
  font-size: 0.9rem;
}
</style>
