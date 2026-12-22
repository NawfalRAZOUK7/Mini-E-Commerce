<script setup lang="ts">
/** Admin: create, edit, deactivate and reactivate the associations (#78). */
import { onMounted, reactive, ref } from 'vue'

import { createAssociation, fetchAdminAssociations, updateAssociation } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminAssociation, AssociationInput } from '@/api/types'
import { UiAlert, UiBadge, UiButton, UiCard, UiInput } from '@/components/ui'
import { slugify } from '@/utils/slug'

const associations = ref<AdminAssociation[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

/** null: no form; 'new': create; an association: edit it. */
const editing = ref<AdminAssociation | 'new' | null>(null)
const saving = ref(false)
const form = reactive({ name: '', slug: '', initials: '', description: '', pickupLocation: '' })

function messageOf(e: unknown, fallback: string): string {
  return e instanceof ApiError && [0, 400, 409].includes(e.status) ? e.message : fallback
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    associations.value = await fetchAdminAssociations()
  } catch (e) {
    error.value = messageOf(e, 'Impossible de charger les associations.')
  } finally {
    loading.value = false
  }
}

function open(target: AdminAssociation | 'new'): void {
  editing.value = target
  const source = target === 'new' ? null : target
  Object.assign(form, {
    name: source?.name ?? '',
    slug: source?.slug ?? '',
    initials: source?.initials ?? '',
    description: source?.description ?? '',
    pickupLocation: source?.pickupLocation ?? '',
  })
}

function onNameInput(): void {
  if (editing.value === 'new') form.slug = slugify(form.name)
}

async function save(): Promise<void> {
  const input: AssociationInput = {
    name: form.name.trim(),
    slug: form.slug.trim(),
    initials: form.initials.trim().toUpperCase(),
    description: form.description.trim() || null,
    pickupLocation: form.pickupLocation.trim() || null,
  }
  saving.value = true
  error.value = null
  try {
    if (editing.value === 'new') {
      const created = await createAssociation(input)
      notice.value = `« ${created.name} » a été créée.`
    } else if (editing.value) {
      const updated = await updateAssociation(editing.value.id, input)
      notice.value = `« ${updated.name} » a été modifiée.`
    }
    editing.value = null
    await load()
  } catch (e) {
    error.value = messageOf(e, 'L’enregistrement a échoué.')
  } finally {
    saving.value = false
  }
}

/** Deactivating hides the association and its products; nothing is deleted (BR11). */
async function toggle(association: AdminAssociation): Promise<void> {
  error.value = null
  try {
    const updated = await updateAssociation(association.id, { isActive: !association.isActive })
    association.isActive = updated.isActive
    notice.value = updated.isActive
      ? `« ${updated.name} » est de nouveau visible.`
      : `« ${updated.name} » et ses produits sont masqués.`
  } catch (e) {
    error.value = messageOf(e, 'Le changement a échoué.')
  }
}

onMounted(load)
</script>

<template>
  <section class="admin">
    <header class="admin__header">
      <h1>Associations</h1>
      <UiButton v-if="!editing" @click="open('new')">Nouvelle association</UiButton>
    </header>

    <UiAlert v-if="notice" tone="success" dismissible @close="notice = null">{{ notice }}</UiAlert>
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>

    <UiCard v-if="editing" as="form" class="editor" @submit.prevent="save">
      <h2>{{ editing === 'new' ? 'Nouvelle association' : `Modifier « ${editing.name} »` }}</h2>
      <div class="editor__row">
        <UiInput
          v-model="form.name"
          label="Nom"
          name="name"
          maxlength="120"
          required
          @input="onNameInput"
        />
        <UiInput
          v-model="form.initials"
          label="Initiales"
          name="initials"
          maxlength="4"
          hint="1 à 4 lettres, affichées dans le logo"
          required
        />
      </div>
      <UiInput
        v-model="form.slug"
        label="Adresse (slug)"
        name="slug"
        maxlength="120"
        hint="Minuscules et tirets : club-photo"
        required
      />
      <UiInput
        v-model="form.pickupLocation"
        label="Lieu de retrait"
        name="pickupLocation"
        maxlength="255"
      />
      <UiInput v-model="form.description" label="Description" name="description" maxlength="2000" />
      <div class="editor__actions">
        <UiButton type="submit" :loading="saving">
          {{ editing === 'new' ? 'Créer l’association' : 'Enregistrer' }}
        </UiButton>
        <UiButton variant="ghost" @click="editing = null">Annuler</UiButton>
      </div>
    </UiCard>

    <p v-if="loading" role="status" class="muted">Chargement des associations…</p>

    <ul v-else class="list">
      <li v-for="association in associations" :key="association.id">
        <UiCard class="row" :class="{ 'row--off': !association.isActive }">
          <span class="row__logo" aria-hidden="true">{{ association.initials }}</span>
          <div class="row__text">
            <strong>{{ association.name }}</strong>
            <span class="muted">/{{ association.slug }}</span>
            <span v-if="association.pickupLocation" class="muted">
              Retrait : {{ association.pickupLocation }}
            </span>
          </div>
          <UiBadge :tone="association.isActive ? 'success' : 'neutral'">
            {{ association.isActive ? 'Active' : 'Masquée' }}
          </UiBadge>
          <div class="row__actions">
            <UiButton
              size="sm"
              variant="secondary"
              :aria-label="`Modifier ${association.name}`"
              @click="open(association)"
            >
              Modifier
            </UiButton>
            <UiButton
              size="sm"
              :variant="association.isActive ? 'danger' : 'secondary'"
              :aria-label="`${association.isActive ? 'Masquer' : 'Réactiver'} ${association.name}`"
              @click="toggle(association)"
            >
              {{ association.isActive ? 'Masquer' : 'Réactiver' }}
            </UiButton>
          </div>
        </UiCard>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.admin {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.admin__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
}

.admin__header h1 {
  margin: 0;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.editor h2 {
  margin: 0;
  font-size: 1.15rem;
}

.editor__row {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: var(--space-3);
}

.editor__actions {
  display: flex;
  gap: var(--space-2);
}

.list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.row--off {
  opacity: 0.65;
}

.row__logo {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 12px;
  background: var(--color-ink);
  color: var(--color-lime);
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 0.8rem;
}

.row__text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.row__actions {
  display: flex;
  gap: var(--space-2);
}

.muted {
  color: var(--color-muted);
  font-size: 0.85rem;
}

@media (max-width: 640px) {
  .row {
    flex-wrap: wrap;
  }

  .editor__row {
    grid-template-columns: 1fr;
  }
}
</style>
