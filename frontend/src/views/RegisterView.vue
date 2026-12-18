<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { redirectAfterLogin } from '@/router/redirect'
import { useAuthStore } from '@/stores/auth'

/** Same rules as the API (RegisterDto): bcrypt only reads 72 bytes. */
const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirm: '',
})
const error = ref<string | null>(null)
const submitting = ref(false)

/** First problem found in the form, checked before calling the API. */
const problem = computed(() => {
  if (!form.firstName.trim() || !form.lastName.trim()) return 'Le prénom et le nom sont requis.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Adresse email invalide.'
  if (form.password.length < PASSWORD_MIN)
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN} caractères.`
  if (form.password.length > PASSWORD_MAX)
    return `Le mot de passe doit contenir au plus ${PASSWORD_MAX} caractères.`
  if (form.password !== form.confirm) return 'Les mots de passe ne correspondent pas.'
  return null
})

async function submit(): Promise<void> {
  error.value = problem.value
  if (error.value) return

  submitting.value = true
  try {
    await auth.register({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      password: form.password,
    })
    await router.replace(redirectAfterLogin(route.query))
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      error.value = 'Un compte existe déjà avec cet email.'
    } else if (e instanceof ApiError && (e.status === 400 || e.status === 0)) {
      error.value = e.message
    } else {
      error.value = 'L’inscription a échoué. Réessayez.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section>
    <h1>Créer un compte</h1>

    <form class="form" novalidate @submit.prevent="submit">
      <p v-if="error" role="alert" class="form__error">{{ error }}</p>

      <div class="form__row">
        <label class="field">
          Prénom
          <input v-model="form.firstName" name="firstName" autocomplete="given-name" required />
        </label>
        <label class="field">
          Nom
          <input v-model="form.lastName" name="lastName" autocomplete="family-name" required />
        </label>
      </div>

      <label class="field">
        Email
        <input v-model="form.email" type="email" name="email" autocomplete="email" required />
      </label>

      <label class="field">
        Mot de passe
        <input
          v-model="form.password"
          type="password"
          name="password"
          autocomplete="new-password"
          required
        />
        <span class="field__hint">Au moins {{ PASSWORD_MIN }} caractères.</span>
      </label>

      <label class="field">
        Confirmer le mot de passe
        <input
          v-model="form.confirm"
          type="password"
          name="confirm"
          autocomplete="new-password"
          required
        />
      </label>

      <button type="submit" class="button" :disabled="submitting">
        {{ submitting ? 'Création…' : 'Créer mon compte' }}
      </button>

      <p class="form__footer">
        Déjà inscrit ?
        <RouterLink :to="{ name: 'login', query: route.query }">Se connecter</RouterLink>
      </p>
    </form>
  </section>
</template>
