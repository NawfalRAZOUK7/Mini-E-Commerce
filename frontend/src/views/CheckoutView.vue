<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { placeOrder } from '@/api/orders'
import { UiButton } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'
import { groupByAssociation, useCartStore } from '@/stores/cart'
import { formatPrice } from '@/utils/format'

const cart = useCartStore()
const { items, total, isEmpty } = storeToRefs(cart)
const { user } = storeToRefs(useAuthStore())
const router = useRouter()

/** One order will be created per group (BR13). */
const groups = computed(() => groupByAssociation(items.value))

const STEPS = ['Panier', 'Validation', 'Confirmation'] as const
/** Index of the current step: the cart is done, the confirmation is the orders page. */
const CURRENT = 1

const submitting = ref(false)
const error = ref<string | null>(null)

async function submitOrder(): Promise<void> {
  error.value = null
  submitting.value = true
  try {
    const orders = await placeOrder(cart.toOrderItems())
    cart.clear()
    await router.push({
      name: 'orders',
      query: { placed: orders.map((order) => order.id).join(',') },
    })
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
  <section class="page">
    <ol class="steps" aria-label="Étapes de la commande">
      <li
        v-for="(label, index) in STEPS"
        :key="label"
        class="step"
        :class="{ 'step--done': index < CURRENT, 'step--current': index === CURRENT }"
        :aria-current="index === CURRENT ? 'step' : undefined"
      >
        <span class="step__dot" aria-hidden="true">{{ index < CURRENT ? '✓' : index + 1 }}</span>
        {{ label }}
      </li>
    </ol>

    <header class="intro">
      <h1 class="intro__title">On <span class="serif">valide ?</span></h1>
      <p class="intro__text">
        Vérifie ta commande : elle sera envoyée aux associations concernées.
      </p>
    </header>

    <div v-if="isEmpty" class="state">
      <p>Ton panier est vide : rien à commander.</p>
      <UiButton :to="{ name: 'catalog' }">Voir le catalogue</UiButton>
    </div>

    <div v-else class="layout">
      <div class="orders">
        <p v-if="groups.length > 1" class="split">
          Ton panier contient des produits de {{ groups.length }} associations : tu recevras
          {{ groups.length }} commandes, une par association.
        </p>

        <section v-for="group in groups" :key="group.key" class="order">
          <h2 class="order__head">
            <span>Commande · {{ group.name }}</span>
            <span>{{ formatPrice(group.subtotal) }}</span>
          </h2>
          <ul class="order__lines">
            <li v-for="item in group.items" :key="item.productId">
              <span>{{ item.quantity }} × {{ item.name }}</span>
              <span>{{ formatPrice(item.price * item.quantity) }}</span>
            </li>
          </ul>
        </section>

        <div class="pickup">
          <p class="pickup__title">Retrait</p>
          <p class="pickup__text">
            Chaque association te prévient quand ta commande est prête. Tu la récupères à son local,
            sur présentation de ton numéro de commande.
          </p>
        </div>
      </div>

      <aside class="payment" aria-labelledby="payment-title">
        <h2 id="payment-title" class="payment__title">Paiement</h2>
        <p v-if="user" class="payment__who">
          Commande au nom de <strong>{{ user.firstName }} {{ user.lastName }}</strong> ·
          {{ user.email }}
        </p>
        <p class="payment__notice">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          <span>
            <strong>Paiement simulé :</strong> aucune carte n’est demandée et aucune somme n’est
            débitée.
          </span>
        </p>

        <p class="payment__total">
          <span>Total</span><strong>{{ formatPrice(total) }}</strong>
        </p>

        <p v-if="error" role="alert" class="payment__error">{{ error }}</p>

        <UiButton
          size="lg"
          block
          :loading="submitting"
          class="payment__confirm"
          @click="submitOrder"
        >
          {{ submitting ? 'Validation…' : 'Confirmer la commande' }}
        </UiButton>
        <RouterLink :to="{ name: 'cart' }" class="payment__back">← Modifier le panier</RouterLink>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.page {
  padding: var(--space-6) 0 var(--space-7);
}

.steps {
  list-style: none;
  margin: 0 0 36px;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 28px;
}

.step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  color: var(--color-muted);
}

.step__dot {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  background: var(--color-surface-muted);
  font-size: var(--text-sm);
}

.step--done,
.step--current {
  color: var(--color-text);
}

.step--done .step__dot {
  background: var(--color-text);
  color: var(--color-background);
}

.step--current .step__dot {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.intro__title {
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

.intro__text {
  margin: var(--space-3) 0 0;
  max-width: 560px;
  font-size: var(--text-lg);
  line-height: 1.55;
  color: var(--color-muted);
}

.state {
  margin-top: var(--space-6);
  padding: var(--space-6) var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
}

.state p {
  margin-top: 0;
}

.layout {
  margin-top: var(--space-6);
  display: flex;
  flex-wrap: wrap;
  gap: 32px;
}

.orders {
  flex: 999 1 560px;
  min-width: 0;
  display: grid;
  gap: 16px;
  align-content: start;
}

.split {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-primary-soft);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.order {
  padding: 20px 22px;
  border-radius: 20px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.order__head {
  margin: 0 0 6px;
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  font-family: var(--font-sans);
  font-size: var(--text-base);
  font-weight: 700;
  letter-spacing: 0;
}

.order__lines {
  list-style: none;
  margin: 0;
  padding: 0;
}

.order__lines li {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 8px 0;
  font-size: 0.9375rem;
}

.pickup {
  padding: 20px 22px;
  border-radius: 20px;
  background: var(--color-surface-muted);
}

.pickup__title {
  margin: 0;
  font-weight: 700;
}

.pickup__text {
  margin: 6px 0 0;
  color: var(--color-muted);
  line-height: 1.55;
}

.payment {
  flex: 1 1 340px;
  align-self: flex-start;
  padding: 28px;
  border-radius: 28px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.payment__title {
  margin: 0;
  font-size: 1.5rem;
}

.payment__who {
  margin: 10px 0 0;
  color: var(--color-muted);
}

.payment__who strong {
  color: var(--color-text);
}

.payment__notice {
  margin: 18px 0 0;
  display: flex;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: var(--color-primary-soft);
  line-height: 1.5;
  font-size: 0.9375rem;
}

.payment__notice svg {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.payment__total {
  margin: 22px 0 0;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 600;
}

.payment__total strong {
  font-family: var(--font-heading);
  font-size: 2.125rem;
}

.payment__error {
  margin: 14px 0 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--text-sm);
}

.payment__confirm {
  margin-top: 20px;
}

.payment__back {
  display: block;
  margin-top: 14px;
  text-align: center;
  font-size: 0.9375rem;
  color: var(--color-primary);
}
</style>
