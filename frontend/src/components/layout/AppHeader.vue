<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'

import AppLogo from '@/components/AppLogo.vue'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'

const auth = useAuthStore()
const { user, isAuthenticated, isAdmin } = storeToRefs(auth)
const { count: cartCount } = storeToRefs(useCartStore())
const router = useRouter()

async function logout(): Promise<void> {
  auth.logout()
  await router.push({ name: 'catalog' })
}
</script>

<template>
  <header class="header">
    <div class="container header__inner">
      <RouterLink :to="{ name: 'catalog' }" class="brand">
        <AppLogo :size="40" />
        <span class="brand__text">
          <span class="brand__name">Mini E-Commerce</span>
          <span class="brand__tagline">La boutique des associations</span>
        </span>
      </RouterLink>

      <nav class="nav" aria-label="Navigation principale">
        <RouterLink :to="{ name: 'catalog' }" class="nav__link">Catalogue</RouterLink>

        <template v-if="isAdmin">
          <RouterLink :to="{ name: 'admin-products' }" class="nav__link">Produits</RouterLink>
          <RouterLink :to="{ name: 'admin-orders' }" class="nav__link">Commandes</RouterLink>
        </template>
        <template v-else>
          <RouterLink v-if="isAuthenticated" :to="{ name: 'orders' }" class="nav__link">
            Mes commandes
          </RouterLink>
          <RouterLink :to="{ name: 'cart' }" class="nav__link">
            Panier
            <span v-if="cartCount > 0" class="badge" :aria-label="`${cartCount} articles`">{{
              cartCount
            }}</span>
          </RouterLink>
        </template>
      </nav>

      <div class="account">
        <template v-if="isAuthenticated">
          <span class="account__name">Bonjour, {{ user?.firstName }}</span>
          <button type="button" class="button button--ghost" @click="logout">Déconnexion</button>
        </template>
        <template v-else>
          <RouterLink :to="{ name: 'login' }" class="nav__link">Connexion</RouterLink>
          <RouterLink :to="{ name: 'register' }" class="button">Créer un compte</RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3) var(--space-5);
  padding-block: var(--space-3);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text);
  text-decoration: none;
  line-height: 1.2;
}

.brand__text {
  display: flex;
  flex-direction: column;
}

.brand__name {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.15rem;
  color: var(--color-primary);
}

.brand__tagline {
  font-size: 0.8rem;
  color: var(--color-muted);
}

.nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  flex: 1;
}

.nav__link {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  color: var(--color-text);
  text-decoration: none;
}

.nav__link:hover {
  background: var(--color-background);
}

.nav__link.router-link-exact-active {
  color: var(--color-primary);
  font-weight: 600;
}

.badge {
  display: inline-block;
  min-width: 1.4rem;
  margin-left: var(--space-1);
  padding: 0 var(--space-1);
  border-radius: 999px;
  background: var(--color-accent);
  color: var(--color-on-primary);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  line-height: 1.4rem;
}

.account {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.account__name {
  color: var(--color-muted);
  font-size: 0.9rem;
}
</style>
