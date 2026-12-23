<script setup lang="ts">
/** #87: I change my first and last name. The email identifies the account: it does not change. */
import { ref } from 'vue'

import { updateProfile } from '@/api/account'
import { ApiError } from '@/api/http'
import { UiAlert, UiButton, UiInput } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const firstName = ref(auth.user?.firstName ?? '')
const lastName = ref(auth.user?.lastName ?? '')
const saving = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)

async function save(): Promise<void> {
  const first = firstName.value.trim()
  const last = lastName.value.trim()
  if (!first || !last) {
    error.value = 'Le prénom et le nom sont requis.'
    return
  }
  saving.value = true
  error.value = null
  try {
    auth.setUser(await updateProfile({ firstName: first, lastName: last }))
    firstName.value = first
    lastName.value = last
    saved.value = true
  } catch (e) {
    error.value = e instanceof ApiError && e.status === 0 ? e.message : 'L’enregistrement a échoué.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <!-- A change of the form hides the last message -->
  <form class="account-form" novalidate @submit.prevent="save" @input="saved = false">
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>
    <UiAlert v-if="saved" tone="success">Ton nom est enregistré.</UiAlert>
    <div class="account-form__row">
      <UiInput
        v-model="firstName"
        label="Prénom"
        name="firstName"
        autocomplete="given-name"
        maxlength="100"
        required
      />
      <UiInput
        v-model="lastName"
        label="Nom"
        name="lastName"
        autocomplete="family-name"
        maxlength="100"
        required
      />
    </div>
    <UiButton type="submit" variant="secondary" :loading="saving">Enregistrer</UiButton>
  </form>
</template>

<style scoped>
.account-form {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
  margin-top: var(--space-3);
}

.account-form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-4);
  width: 100%;
}
</style>
