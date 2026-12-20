<script setup lang="ts">
/** Admin: give the manager role (with its association) or take it back (#78). */
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'

import { fetchAdminAssociations, fetchUsers, updateUserRole } from '@/api/admin'
import { ApiError } from '@/api/http'
import type { AdminAssociation, AdminUser, UserRole } from '@/api/types'
import { UiAlert, UiBadge, UiButton } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

const ROLE_LABELS: Record<UserRole, string> = {
  CUSTOMER: 'Client',
  MANAGER: 'Manager',
  ADMIN: 'Admin',
}

const { user: me } = storeToRefs(useAuthStore())

const users = ref<AdminUser[]>([])
const associations = ref<AdminAssociation[]>([])
const activeAssociations = computed(() => associations.value.filter((a) => a.isActive))
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)

/** Choices being edited, per user id, before "Enregistrer". */
const drafts = ref<Record<number, { role: UserRole; associationId: number | '' }>>({})
const savingId = ref<number | null>(null)

function draftOf(user: AdminUser) {
  drafts.value[user.id] ??= { role: user.role, associationId: user.association?.id ?? '' }
  return drafts.value[user.id]!
}

function changed(user: AdminUser): boolean {
  const draft = draftOf(user)
  return (
    draft.role !== user.role ||
    (draft.role === 'MANAGER' && draft.associationId !== (user.association?.id ?? ''))
  )
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    ;[users.value, associations.value] = await Promise.all([fetchUsers(), fetchAdminAssociations()])
    drafts.value = {}
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Impossible de charger les comptes.'
  } finally {
    loading.value = false
  }
}

async function save(user: AdminUser): Promise<void> {
  const draft = draftOf(user)
  error.value = null
  if (draft.role === 'MANAGER' && draft.associationId === '') {
    error.value = `Choisis l’association de ${user.firstName} ${user.lastName}.`
    return
  }
  savingId.value = user.id
  try {
    const updated = await updateUserRole(
      user.id,
      draft.role,
      draft.role === 'MANAGER' ? Number(draft.associationId) : null,
    )
    Object.assign(user, { role: updated.role, association: updated.association })
    notice.value = `${updated.firstName} ${updated.lastName} est maintenant ${ROLE_LABELS[updated.role].toLowerCase()}${updated.association ? ` (${updated.association.name})` : ''}.`
  } catch (e) {
    error.value =
      e instanceof ApiError && [0, 400].includes(e.status) ? e.message : 'Le changement a échoué.'
  } finally {
    savingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <section class="admin">
    <h1>Utilisateurs</h1>
    <p class="muted">
      Un manager gère les produits et les commandes de son association. Tu ne peux pas changer ton
      propre rôle.
    </p>

    <UiAlert v-if="notice" tone="success" dismissible @close="notice = null">{{ notice }}</UiAlert>
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>

    <p v-if="loading" role="status" class="muted">Chargement des comptes…</p>

    <div v-else class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Rôle actuel</th>
            <th scope="col">Nouveau rôle</th>
            <th scope="col">Association</th>
            <th scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td>
              {{ user.firstName }} {{ user.lastName }}
              <span class="muted block">{{ user.email }}</span>
            </td>
            <td>
              <UiBadge
                :tone="
                  user.role === 'ADMIN' ? 'ink' : user.role === 'MANAGER' ? 'brand' : 'neutral'
                "
              >
                {{ ROLE_LABELS[user.role] }}
              </UiBadge>
              <span v-if="user.association" class="muted block">{{ user.association.name }}</span>
            </td>
            <template v-if="user.id === me?.id">
              <td colspan="3" class="muted">C’est toi</td>
            </template>
            <template v-else>
              <td>
                <select
                  v-model="draftOf(user).role"
                  class="ui-control"
                  :aria-label="`Rôle de ${user.firstName} ${user.lastName}`"
                >
                  <option v-for="(label, role) in ROLE_LABELS" :key="role" :value="role">
                    {{ label }}
                  </option>
                </select>
              </td>
              <td>
                <select
                  v-if="draftOf(user).role === 'MANAGER'"
                  v-model="draftOf(user).associationId"
                  class="ui-control"
                  :aria-label="`Association de ${user.firstName} ${user.lastName}`"
                >
                  <option value="" disabled>Choisir…</option>
                  <option v-for="a in activeAssociations" :key="a.id" :value="a.id">
                    {{ a.name }}
                  </option>
                </select>
                <span v-else class="muted">—</span>
              </td>
              <td>
                <UiButton
                  size="sm"
                  :disabled="!changed(user)"
                  :loading="savingId === user.id"
                  @click="save(user)"
                >
                  Enregistrer
                </UiButton>
              </td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.admin {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.admin h1 {
  margin: 0;
}

.table-wrap {
  overflow-x: auto;
}

.table {
  width: 100%;
  border-collapse: collapse;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}

.table th,
.table td {
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
}

.table th {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-muted);
}

.muted {
  color: var(--color-muted);
  font-size: 0.85rem;
}

.block {
  display: block;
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
