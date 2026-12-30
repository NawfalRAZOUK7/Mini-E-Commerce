<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AppLogo from '@/components/AppLogo.vue'
import { useTheme } from '@/composables/useTheme'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'

const auth = useAuthStore()
const { user, isAuthenticated, isAdmin, isManager } = storeToRefs(auth)
const { count: cartCount } = storeToRefs(useCartStore())
const router = useRouter()
const route = useRoute()
const { theme, toggleTheme } = useTheme()

/** Menu of small screens; closed again after each navigation. */
const menuOpen = ref(false)
watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
    manageOpen.value = false
  },
)

/**
 * #237: the admin pages used less often sit in a "Gestion" menu, so the links of
 * the admin fit on one line.
 */
const MANAGE_PAGES = [
  { name: 'admin-associations', label: 'Associations' },
  { name: 'admin-users', label: 'Utilisateurs' },
  { name: 'admin-features', label: 'Fonctionnalités' },
] as const
const manageOpen = ref(false)
const manage = ref<HTMLElement | null>(null)
const manageToggle = ref<HTMLButtonElement | null>(null)
const inManage = computed(() => MANAGE_PAGES.some((page) => page.name === route.name))

function closeManage(): void {
  if (!manageOpen.value) return
  manageOpen.value = false
  manageToggle.value?.focus()
}

/** A click outside the "Gestion" menu closes it. */
function onDocumentClick(event: MouseEvent): void {
  if (manageOpen.value && !manage.value?.contains(event.target as Node)) {
    manageOpen.value = false
  }
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))

async function logout(): Promise<void> {
  auth.logout()
  await router.push({ name: 'home' })
}
</script>

<template>
  <header class="header">
    <div class="container header__inner">
      <RouterLink :to="{ name: 'home' }" class="brand" aria-label="Mini E-Commerce, accueil">
        <AppLogo :size="36" />
        <span class="brand__name">Mini E-Commerce</span>
      </RouterLink>

      <button
        type="button"
        class="icon-button header__theme"
        :aria-label="theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'"
        @click="toggleTheme"
      >
        <svg
          v-if="theme === 'dark'"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          />
        </svg>
        <svg
          v-else
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      </button>

      <button
        type="button"
        class="icon-button header__burger"
        :aria-expanded="menuOpen"
        aria-controls="main-menu"
        :aria-label="menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'"
        @click="menuOpen = !menuOpen"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path v-if="menuOpen" d="M6 6l12 12M18 6L6 18" />
          <path v-else d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <div id="main-menu" class="menu" :class="{ 'menu--open': menuOpen }">
        <nav class="nav" aria-label="Navigation principale">
          <RouterLink :to="{ name: 'catalog' }" class="nav__link">Catalogue</RouterLink>
          <!-- The admin has the back office page of the associations instead -->
          <RouterLink v-if="!isAdmin" :to="{ name: 'associations' }" class="nav__link">
            Associations
          </RouterLink>

          <template v-if="isAdmin">
            <RouterLink :to="{ name: 'admin-dashboard' }" class="nav__link"
              >Tableau de bord</RouterLink
            >
            <RouterLink :to="{ name: 'admin-products' }" class="nav__link">Produits</RouterLink>
            <RouterLink :to="{ name: 'admin-orders' }" class="nav__link">Commandes</RouterLink>
            <div ref="manage" class="dropdown" @keydown.esc="closeManage">
              <button
                ref="manageToggle"
                type="button"
                class="nav__link dropdown__toggle"
                :class="{ 'router-link-active': inManage }"
                :aria-expanded="manageOpen"
                aria-controls="manage-menu"
                @click="manageOpen = !manageOpen"
              >
                Gestion
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              <div
                id="manage-menu"
                class="dropdown__panel"
                :class="{ 'dropdown__panel--open': manageOpen }"
              >
                <RouterLink
                  v-for="page in MANAGE_PAGES"
                  :key="page.name"
                  :to="{ name: page.name }"
                  class="nav__link"
                >
                  {{ page.label }}
                </RouterLink>
              </div>
            </div>
          </template>
          <template v-else-if="isManager">
            <RouterLink :to="{ name: 'manager-dashboard' }" class="nav__link"
              >Tableau de bord</RouterLink
            >
            <RouterLink :to="{ name: 'manager-products' }" class="nav__link"
              >Mes produits</RouterLink
            >
            <RouterLink :to="{ name: 'manager-orders' }" class="nav__link">Commandes</RouterLink>
          </template>
          <template v-else-if="isAuthenticated">
            <RouterLink :to="{ name: 'orders' }" class="nav__link">Mes commandes</RouterLink>
            <RouterLink :to="{ name: 'favorites' }" class="nav__link">Favoris</RouterLink>
          </template>
        </nav>

        <div class="account">
          <!-- Only customers can order (the API refuses the checkout to the staff) -->
          <RouterLink v-if="!isAdmin && !isManager" :to="{ name: 'cart' }" class="pill">
            Panier
            <span v-if="cartCount > 0" class="badge" :aria-label="`${cartCount} articles`">{{
              cartCount
            }}</span>
          </RouterLink>
          <template v-if="isAuthenticated">
            <RouterLink :to="{ name: 'account' }" class="account__name" title="Mon compte">
              Bonjour, {{ user?.firstName }}
            </RouterLink>
            <button type="button" class="pill logout" @click="logout">Déconnexion</button>
          </template>
          <template v-else>
            <RouterLink :to="{ name: 'login' }" class="nav__link">Connexion</RouterLink>
            <RouterLink :to="{ name: 'register' }" class="pill pill--primary">
              Créer un compte
            </RouterLink>
          </template>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in srgb, var(--color-background) 82%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--color-border);
}

.header__inner {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--header-height);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-right: var(--space-4);
  color: var(--color-text);
  text-decoration: none;
}

.brand__name {
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.1rem;
  white-space: nowrap;
}

.menu {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.nav {
  flex: 1;
  display: flex;
  gap: 2px;
}

.nav__link {
  padding: 10px 14px;
  border-radius: var(--radius-pill);
  color: var(--color-text);
  text-decoration: none;
  white-space: nowrap;
}

.nav__link:hover {
  background: var(--color-surface-muted);
}

.nav__link.router-link-active {
  color: var(--color-primary);
  font-weight: 600;
}

.dropdown {
  position: relative;
}

.dropdown__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}

.dropdown__toggle[aria-expanded='true'] svg {
  transform: rotate(180deg);
}

.dropdown__panel {
  display: none;
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  min-width: 12rem;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: 18px;
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
}

.dropdown__panel--open {
  display: flex;
}

.account {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.account__name {
  color: var(--color-muted);
  font-size: 0.9rem;
  white-space: nowrap;
}

a.account__name {
  text-decoration: none;
}

a.account__name:hover,
a.account__name.router-link-active {
  color: var(--color-primary);
}

.icon-button,
.pill {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  cursor: pointer;
}

.icon-button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
}

.header__theme {
  order: 2;
}

.header__burger {
  display: none;
  order: 3;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  padding: 10px 16px;
  text-decoration: none;
  white-space: nowrap;
}

.pill--primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 600;
}

.badge {
  display: inline-block;
  min-width: 1.4rem;
  padding: 0 var(--space-1);
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  color: var(--color-ink);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  line-height: 1.4rem;
}

/* Between tablets and laptops the links of the admin need a little less room */
@media (min-width: 960px) and (max-width: 1199px) {
  .nav__link {
    padding: 10px 10px;
  }
}

/* ... and below 1100 px the logo alone stands for the name (it keeps its aria-label) */
@media (min-width: 960px) and (max-width: 1099px) {
  .brand__name {
    display: none;
  }
}

/* Small screens: the links fold into a menu opened by the burger button */
@media (max-width: 959px) {
  .brand {
    margin-right: auto;
  }

  .header__burger {
    display: grid;
  }

  .menu {
    display: none;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    padding: var(--space-4);
    background: var(--color-background);
    border-bottom: 1px solid var(--color-border);
    box-shadow: var(--shadow-lg);
  }

  .menu--open {
    display: flex;
  }

  .nav,
  .account {
    flex-direction: column;
    align-items: stretch;
  }

  .nav__link,
  .pill {
    justify-content: center;
    text-align: center;
  }

  .account__name {
    text-align: center;
  }

  /* In the burger menu the "Gestion" links are listed with the others */
  .dropdown__toggle {
    display: none;
  }

  .dropdown__panel {
    display: flex;
    position: static;
    padding: 0;
    border: 0;
    box-shadow: none;
    background: none;
  }
}
</style>
