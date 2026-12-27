<script setup lang="ts">
/**
 * #87: I change my password, after typing the current one. My other sessions
 * end; this one goes on with the new token.
 */
import { ref } from 'vue'

import { changePassword } from '@/api/account'
import { ApiError } from '@/api/http'
import { UiAlert, UiButton, UiInput } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

/** Same rules as at sign-up (bcrypt only uses 72 bytes). */
const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

const auth = useAuthStore()

const current = ref('')
const next = ref('')
const confirm = ref('')
const saving = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)

/** What is wrong with the form, before asking the API. */
function problem(): string | null {
  if (!current.value) return 'Tape ton mot de passe actuel.'
  if (next.value.length < PASSWORD_MIN) {
    return `Le nouveau mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`
  }
  if (next.value.length > PASSWORD_MAX) {
    return `Le nouveau mot de passe doit faire au plus ${PASSWORD_MAX} caractères.`
  }
  if (next.value !== confirm.value) return 'Les deux nouveaux mots de passe sont différents.'
  if (next.value === current.value) {
    return 'Le nouveau mot de passe doit être différent de l’actuel.'
  }
  return null
}

/** The API speaks English: the cases the user can fix get a French message. */
function apiMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Le changement a échoué.'
  if (e.status === 400) return 'Le mot de passe actuel n’est pas le bon.'
  if (e.status === 429) return 'Trop de tentatives. Réessaie dans une minute.'
  if (e.status === 0) return e.message
  return 'Le changement a échoué.'
}

async function save(): Promise<void> {
  saved.value = false
  error.value = problem()
  if (error.value) return
  saving.value = true
  try {
    auth.startSession(await changePassword(current.value, next.value))
    current.value = ''
    next.value = ''
    confirm.value = ''
    saved.value = true
  } catch (e) {
    error.value = apiMessage(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="account-form" novalidate @submit.prevent="save">
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>
    <UiAlert v-if="saved" tone="success">
      Ton mot de passe est changé. Tes autres sessions (autres appareils) sont fermées.
    </UiAlert>
    <UiInput
      v-model="current"
      label="Mot de passe actuel"
      type="password"
      name="currentPassword"
      autocomplete="current-password"
      required
    />
    <div class="account-form__row">
      <UiInput
        v-model="next"
        label="Nouveau mot de passe"
        :hint="`Au moins ${PASSWORD_MIN} caractères.`"
        type="password"
        name="newPassword"
        autocomplete="new-password"
        required
      />
      <UiInput
        v-model="confirm"
        label="Confirme le nouveau mot de passe"
        type="password"
        name="confirmPassword"
        autocomplete="new-password"
        required
      />
    </div>
    <UiButton type="submit" variant="secondary" :loading="saving">
      Changer mon mot de passe
    </UiButton>
  </form>
</template>

<style scoped>
.account-form {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
  margin-top: var(--space-3);
}

.account-form > :deep(.ui-field) {
  width: 100%;
}

.account-form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-4);
  width: 100%;
}
</style>
