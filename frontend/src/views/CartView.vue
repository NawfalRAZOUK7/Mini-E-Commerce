<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import ProductArt from '@/components/ProductArt.vue'
import { UiButton } from '@/components/ui'
import { groupByAssociation, lineKey, maxQuantity, useCartStore } from '@/stores/cart'
import { formatPrice } from '@/utils/format'
import { ART_TINTS, productArtKind } from '@/utils/productArt'
import { withVariant } from '@/utils/variant'

const cart = useCartStore()
const { items, count, total, isEmpty } = storeToRefs(cart)

/** One order per association at checkout (BR13): the cart shows the same split. */
const groups = computed(() => groupByAssociation(items.value))

function initialsOf(name: string, initials?: string): string {
  return initials ?? name.slice(0, 3).toUpperCase()
}
</script>

<template>
  <section class="page">
    <header class="intro">
      <h1 class="intro__title">Ton <span class="serif">panier</span></h1>
      <p class="intro__text">Les prix et le stock sont vérifiés au moment de la commande.</p>
    </header>

    <div v-if="isEmpty" class="state">
      <p>Ton panier est vide.</p>
      <UiButton :to="{ name: 'catalog' }">Voir le catalogue</UiButton>
    </div>

    <div v-else class="layout">
      <div class="groups">
        <section v-for="group in groups" :key="group.key" class="group">
          <h2 class="group__title">
            <span class="group__initials" aria-hidden="true">{{
              initialsOf(group.name, group.items[0]?.association?.initials)
            }}</span>
            {{ group.name }}
            <span class="group__subtotal">Sous-total {{ formatPrice(group.subtotal) }}</span>
          </h2>

          <ul class="lines">
            <li v-for="item in group.items" :key="lineKey(item)" class="line">
              <div
                class="line__art"
                :style="{ background: ART_TINTS[productArtKind(item.name)] }"
                aria-hidden="true"
              >
                <img v-if="item.imageUrl" :src="item.imageUrl" alt="" />
                <div v-else class="line__drawing">
                  <ProductArt :kind="productArtKind(item.name)" />
                </div>
              </div>

              <div class="line__info">
                <RouterLink
                  :to="{ name: 'product', params: { id: item.productId } }"
                  class="line__name"
                >
                  {{ item.name }}
                </RouterLink>
                <div v-if="item.variantLabel" class="line__variant">
                  Variante : <strong>{{ item.variantLabel }}</strong>
                </div>
                <div class="line__unit">{{ formatPrice(item.price) }} l’unité</div>
              </div>

              <div
                class="stepper"
                role="group"
                :aria-label="`Quantité de ${withVariant(item.name, item.variantLabel)}`"
              >
                <button
                  type="button"
                  :aria-label="`Retirer un ${withVariant(item.name, item.variantLabel)}`"
                  :disabled="item.quantity <= 1"
                  @click="
                    cart.setQuantity(item.productId, item.quantity - 1, item.variantId ?? null)
                  "
                >
                  −
                </button>
                <span class="stepper__value">{{ item.quantity }}</span>
                <button
                  type="button"
                  :aria-label="`Ajouter un ${withVariant(item.name, item.variantLabel)}`"
                  :disabled="item.quantity >= maxQuantity(item)"
                  @click="
                    cart.setQuantity(item.productId, item.quantity + 1, item.variantId ?? null)
                  "
                >
                  +
                </button>
              </div>

              <span class="line__total">{{ formatPrice(item.price * item.quantity) }}</span>

              <button
                type="button"
                class="line__remove"
                :aria-label="`Retirer ${withVariant(item.name, item.variantLabel)} du panier`"
                @click="cart.remove(item.productId, item.variantId ?? null)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </li>
          </ul>
        </section>

        <UiButton variant="secondary" @click="cart.clear()">Vider le panier</UiButton>
      </div>

      <aside class="summary" aria-labelledby="summary-title">
        <h2 id="summary-title" class="summary__title">Récapitulatif</h2>
        <dl class="summary__rows">
          <div>
            <dt>{{ count }} article{{ count > 1 ? 's' : '' }}</dt>
            <dd>{{ formatPrice(total) }}</dd>
          </div>
          <div>
            <dt>Retrait sur le campus</dt>
            <dd class="summary__free">Gratuit</dd>
          </div>
        </dl>
        <p class="summary__total">
          <span>Total</span><strong>{{ formatPrice(total) }}</strong>
        </p>
        <p v-if="groups.length > 1" class="summary__split">
          Ton panier contient des produits de <strong>{{ groups.length }} associations</strong> : tu
          recevras <strong>{{ groups.length }} commandes</strong>, une par association.
        </p>
        <UiButton :to="{ name: 'checkout' }" size="lg" block>Passer la commande →</UiButton>
        <RouterLink :to="{ name: 'catalog' }" class="summary__more"
          >Continuer mes achats</RouterLink
        >
      </aside>
    </div>
  </section>
</template>

<style scoped>
.page {
  padding: var(--space-6) 0 var(--space-7);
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

.groups {
  flex: 999 1 560px;
  min-width: 0;
}

.group {
  margin-bottom: 26px;
}

.group__title {
  margin: 0 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-sans);
  font-size: var(--text-base);
  letter-spacing: 0;
}

.group__initials {
  /* Visible edge in dark mode, where the ink square meets a dark background */
  box-shadow: inset 0 0 0 1px var(--color-border);
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--color-ink);
  color: var(--color-lime);
  font-family: var(--font-heading);
  font-size: 11px;
  font-weight: 700;
}

.group__subtotal {
  margin-left: auto;
  color: var(--color-muted);
  font-weight: 500;
  font-size: var(--text-sm);
}

.lines {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
}

.line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  padding: 18px;
  border-radius: 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.line__art {
  position: relative;
  flex-shrink: 0;
  width: 96px;
  height: 96px;
  border-radius: 18px;
  overflow: hidden;
}

.line__art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.line__drawing {
  position: absolute;
  inset: 16%;
}

.line__info {
  flex: 1 1 200px;
  min-width: 0;
}

.line__name {
  font-weight: 600;
  color: inherit;
  text-decoration: none;
}

.line__name:hover {
  text-decoration: underline;
}

.line__variant {
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.line__unit {
  margin-top: 4px;
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
}

.stepper button {
  width: 44px;
  height: 44px;
  border: 0;
  background: none;
  color: var(--color-text);
  font-size: 1.125rem;
  cursor: pointer;
}

.stepper button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.stepper__value {
  width: 28px;
  text-align: center;
  font-weight: 700;
}

.line__total {
  width: 96px;
  text-align: right;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: var(--text-lg);
}

.line__remove {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: none;
  color: var(--color-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.line__remove:hover {
  color: var(--color-danger);
  border-color: var(--color-danger);
}

.line__remove svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}

.summary {
  flex: 1 1 320px;
  align-self: flex-start;
  position: sticky;
  top: calc(var(--header-height) + var(--space-4));
  padding: 28px;
  border-radius: 28px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

.summary__title {
  margin: 0 0 18px;
  font-size: 1.5rem;
}

.summary__rows {
  margin: 0;
  display: grid;
  gap: 10px;
  font-size: 0.9375rem;
}

.summary__rows div {
  display: flex;
  justify-content: space-between;
}

.summary__rows dt {
  color: var(--color-muted);
}

.summary__rows dd {
  margin: 0;
}

.summary__free {
  color: var(--color-success);
  font-weight: 600;
}

.summary__total {
  margin: 18px 0 0;
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-weight: 600;
}

.summary__total strong {
  font-family: var(--font-heading);
  font-size: 2.125rem;
}

.summary__split {
  margin: 14px 0 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-primary-soft);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.summary :deep(.ui-button) {
  margin-top: 20px;
}

.summary__more {
  display: block;
  margin-top: 14px;
  text-align: center;
  font-size: 0.9375rem;
  color: var(--color-primary);
}

@media (max-width: 560px) {
  .line__total {
    width: auto;
    margin-left: auto;
  }
}
</style>
