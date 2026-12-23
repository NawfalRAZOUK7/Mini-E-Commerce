<script setup lang="ts">
/** #121: the associations of the campus, each with a link to its page. */
import { onMounted, ref } from 'vue'

import { fetchAssociations } from '@/api/associations'
import { ApiError } from '@/api/http'
import type { Association } from '@/api/types'
import AssoLogo from '@/components/association/AssoLogo.vue'
import { UiButton } from '@/components/ui'

const associations = ref<Association[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

function productCount(association: Association): string {
  const count = association.productCount ?? 0
  if (count === 0) return 'Pas encore de produit'
  return `${count} produit${count > 1 ? 's' : ''}`
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    associations.value = await fetchAssociations()
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0
        ? e.message
        : 'Impossible de charger les associations.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="page">
    <header class="intro">
      <h1 class="intro__title">Les <span class="serif">associations</span></h1>
      <p class="intro__text">
        Chaque association vend ses produits et prépare ses commandes : on les retire chez elle, sur
        le campus.
      </p>
    </header>

    <p v-if="loading" role="status" class="state">Chargement des associations…</p>

    <div v-else-if="error" role="alert" class="state state--error">
      <p>{{ error }}</p>
      <UiButton @click="load">Réessayer</UiButton>
    </div>

    <p v-else-if="associations.length === 0" class="state">Aucune association pour le moment.</p>

    <ul v-else class="grid">
      <li v-for="association in associations" :key="association.id">
        <RouterLink :to="{ name: 'association', params: { slug: association.slug } }" class="card">
          <AssoLogo :initials="association.initials" />
          <div class="card__body">
            <h2 class="card__name">{{ association.name }}</h2>
            <p v-if="association.description" class="card__description">
              {{ association.description }}
            </p>
            <p class="card__meta">
              <span>{{ productCount(association) }}</span>
              <span v-if="association.pickupLocation">
                · Retrait : {{ association.pickupLocation }}
              </span>
            </p>
          </div>
          <span class="card__arrow" aria-hidden="true">→</span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.page {
  padding: var(--space-6) 0 var(--space-7);
}

.intro {
  margin-bottom: var(--space-6);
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
  max-width: 600px;
  font-size: var(--text-lg);
  line-height: 1.55;
  color: var(--color-muted);
}

.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.grid > li {
  display: flex;
}

.card {
  flex: 1;
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
}

.card:hover {
  border-color: var(--color-primary);
  transform: translateY(-2px);
}

.card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.card__body {
  flex: 1;
  min-width: 0;
}

.card__name {
  margin: 0;
  font-size: 1.25rem;
}

.card__description {
  margin: var(--space-2) 0 0;
  color: var(--color-muted);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card__meta {
  margin: var(--space-3) 0 0;
  font-size: var(--text-sm);
  font-weight: 600;
}

.card__arrow {
  font-size: 1.25rem;
  color: var(--color-primary);
}

.state {
  padding: var(--space-6) var(--space-5);
  text-align: center;
  color: var(--color-muted);
  background: var(--color-surface);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
}

.state--error {
  color: var(--color-danger);
}

.state p {
  margin-top: 0;
}

@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }

  .card:hover {
    transform: none;
  }
}
</style>
