<script setup lang="ts">
/**
 * Admin (#237): switch a feature on or off without a new deployment, for everyone
 * or for some associations only (#205), and see who changed what.
 */
import { computed, onMounted, ref } from 'vue'

import {
  fetchAdminAssociations,
  fetchAdminFeatures,
  fetchFeatureChanges,
  updateFeature,
} from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminAssociation, AdminFeature, FeatureChange, FeatureState } from '@/api/types'
import { UiAlert, UiBadge, UiButton } from '@/components/ui'

type Mode = 'off' | 'all' | 'some'

const MODE_LABELS: Record<Mode, string> = {
  off: 'Désactivée',
  all: 'Activée pour tous',
  some: 'Pour certaines associations',
}

const features = ref<AdminFeature[]>([])
const associations = ref<AdminAssociation[]>([])
const changes = ref<FeatureChange[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const savingKey = ref<string | null>(null)

/** Choices being edited, per flag, before "Enregistrer". */
const drafts = ref<Record<string, { mode: Mode; ids: number[] }>>({})

const names = computed(() => new Map(associations.value.map((a) => [a.id, a.name])))

function modeOf(state: FeatureState): Mode {
  if (!state.enabled) return 'off'
  return state.associationIds ? 'some' : 'all'
}

function draftOf(flag: AdminFeature) {
  drafts.value[flag.key] ??= { mode: modeOf(flag), ids: [...(flag.associationIds ?? [])] }
  return drafts.value[flag.key]!
}

/** The body of the PATCH; an off flag keeps its associations for the next time. */
function stateOf(flag: AdminFeature): FeatureState {
  const draft = draftOf(flag)
  if (draft.mode === 'off') return { enabled: false, associationIds: flag.associationIds }
  if (draft.mode === 'all') return { enabled: true, associationIds: null }
  return { enabled: true, associationIds: [...draft.ids].sort((a, b) => a - b) }
}

function changed(flag: AdminFeature): boolean {
  const state = stateOf(flag)
  return (
    state.enabled !== flag.enabled ||
    (state.associationIds ?? []).join() !== (flag.associationIds ?? []).join()
  )
}

/** "BDE Sciences, Gala"; an association removed since shows its number. */
function listOf(ids: number[]): string {
  return ids.map((id) => names.value.get(id) ?? `#${id}`).join(', ')
}

/** "désactivée", "activée pour tous" or "activée pour BDE Sciences, Gala". */
function describe(state: FeatureState): string {
  if (!state.enabled) return 'désactivée'
  return `activée pour ${state.associationIds ? listOf(state.associationIds) : 'tous'}`
}

function byOf(change: FeatureChange): string {
  return change.by ? `${change.by.firstName} ${change.by.lastName}` : 'un compte supprimé'
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    ;[features.value, associations.value, changes.value] = await Promise.all([
      fetchAdminFeatures(),
      fetchAdminAssociations(),
      fetchFeatureChanges(),
    ])
    drafts.value = {}
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0
        ? e.message
        : 'Impossible de charger les fonctionnalités.'
  } finally {
    loading.value = false
  }
}

async function save(flag: AdminFeature): Promise<void> {
  error.value = null
  const state = stateOf(flag)
  if (draftOf(flag).mode === 'some' && !state.associationIds?.length) {
    error.value = `Choisis au moins une association pour « ${flag.key} ».`
    return
  }
  savingKey.value = flag.key
  try {
    Object.assign(flag, await updateFeature(flag.key, state))
    delete drafts.value[flag.key]
    notice.value = `« ${flag.key} » est maintenant ${describe(flag)}.`
    changes.value = await fetchFeatureChanges()
  } catch (e) {
    error.value =
      e instanceof ApiError && [0, 400, 404].includes(e.status)
        ? e.message
        : 'Le changement a échoué.'
  } finally {
    savingKey.value = null
  }
}

onMounted(load)
</script>

<template>
  <section class="bo-page">
    <header>
      <h1 class="bo-title">Fonctionnalités <span class="serif">à la carte</span></h1>
      <p class="bo-lead">
        Une fonctionnalité désactivée n’existe pour personne. Active-la pour tous, ou d’abord pour
        quelques associations. Le changement s’applique en quelques secondes, sans redéploiement.
      </p>
    </header>

    <UiAlert v-if="notice" tone="success" dismissible @close="notice = null">{{ notice }}</UiAlert>
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>

    <p v-if="loading" role="status" class="bo-state">Chargement des fonctionnalités…</p>

    <template v-else>
      <div class="bo-panel">
        <table class="bo-table">
          <thead>
            <tr>
              <th scope="col">Fonctionnalité</th>
              <th scope="col">État actuel</th>
              <th scope="col">Nouvel état</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="flag in features" :key="flag.key" :data-flag="flag.key">
              <td>
                <code>{{ flag.key }}</code>
                <span class="muted block">{{ flag.description }}</span>
              </td>
              <td>
                <UiBadge :tone="flag.enabled ? 'brand' : 'neutral'">
                  {{ flag.enabled ? 'Activée' : 'Désactivée' }}
                </UiBadge>
                <span v-if="flag.enabled" class="muted block">
                  {{ flag.associationIds ? listOf(flag.associationIds) : 'Tous' }}
                </span>
              </td>
              <td>
                <select
                  v-model="draftOf(flag).mode"
                  class="ui-control"
                  :aria-label="`État de ${flag.key}`"
                >
                  <option v-for="(label, mode) in MODE_LABELS" :key="mode" :value="mode">
                    {{ label }}
                  </option>
                </select>
                <fieldset v-if="draftOf(flag).mode === 'some'" class="choices">
                  <legend class="sr-only">Associations de {{ flag.key }}</legend>
                  <label v-for="a in associations" :key="a.id" class="choice">
                    <input v-model="draftOf(flag).ids" type="checkbox" :value="a.id" />
                    {{ a.name }}
                    <span v-if="!a.isActive" class="muted">(inactive)</span>
                  </label>
                </fieldset>
              </td>
              <td>
                <UiButton
                  size="sm"
                  :disabled="!changed(flag)"
                  :loading="savingKey === flag.key"
                  @click="save(flag)"
                >
                  Enregistrer
                </UiButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <section class="bo-panel" aria-labelledby="changes-title">
        <h2 id="changes-title" class="bo-panel__title">Derniers changements</h2>
        <p v-if="changes.length === 0" class="muted empty">Aucun changement pour l’instant.</p>
        <ol v-else class="log">
          <li v-for="change in changes" :key="change.id">
            <time :datetime="change.at">{{ dateFormat.format(new Date(change.at)) }}</time>
            <span>
              <code>{{ change.key }}</code> : {{ describe(change.before) }} →
              <strong>{{ describe(change.after) }}</strong>, par {{ byOf(change) }}
            </span>
          </li>
        </ol>
      </section>
    </template>
  </section>
</template>

<style scoped>
.muted {
  color: var(--color-muted);
  font-size: 0.85rem;
}

.block {
  display: block;
}

.choices {
  display: grid;
  gap: 0.25rem;
  margin: 0.5rem 0 0;
  padding: 0;
  border: 0;
}

.choice {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.9rem;
}

.empty {
  margin: 0;
  padding: 4px 20px 20px;
}

.log {
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 4px 20px 20px;
  list-style: none;
}

.log li {
  display: grid;
  grid-template-columns: 8.5rem 1fr;
  gap: 0.75rem;
}

.log time {
  color: var(--color-muted);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
