<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import { redirectAfterLogin } from '@/router/redirect'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const error = ref<string | null>(null)
const submitting = ref(false)

async function submit(): Promise<void> {
  error.value = null
  submitting.value = true
  try {
    await auth.login(email.value.trim(), password.value)
    await router.replace(redirectAfterLogin(route.query))
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 401
        ? 'Email ou mot de passe incorrect.'
        : e instanceof ApiError && e.status === 0
          ? e.message
          : 'La connexion a échoué. Réessayez.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section>
    <h1>Connexion</h1>

    <form class="form" novalidate @submit.prevent="submit">
      <p v-if="error" role="alert" class="form__error">{{ error }}</p>

      <label class="field">
        Email
        <input v-model="email" type="email" name="email" autocomplete="email" required />
      </label>

      <label class="field">
        Mot de passe
        <input
          v-model="password"
          type="password"
          name="password"
          autocomplete="current-password"
          required
        />
      </label>

      <button type="submit" class="button" :disabled="submitting || !email || !password">
        {{ submitting ? 'Connexion…' : 'Se connecter' }}
      </button>

      <p class="form__footer">
        Pas encore de compte ?
        <RouterLink :to="{ name: 'register', query: route.query }">Créer un compte</RouterLink>
      </p>
    </form>
  </section>
</template>
