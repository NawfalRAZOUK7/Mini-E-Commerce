<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import { UiButton, UiInput } from '@/components/ui'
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
        : e instanceof ApiError && e.status === 429
          ? 'Trop de tentatives. Réessaie dans une minute.'
          : e instanceof ApiError && e.status === 0
            ? e.message
            : 'La connexion a échoué. Réessayez.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <form class="auth-form" novalidate @submit.prevent="submit">
      <h1 class="title">Bon <span class="serif">retour.</span></h1>

      <p v-if="route.query.deleted" role="status" class="notice">
        Ton compte a été supprimé. Tes commandes restent connues des associations, sans tes données
        personnelles.
      </p>
      <p v-if="route.query.reset" role="status" class="notice">
        Ton mot de passe est changé. Connecte-toi avec le nouveau.
      </p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>

      <UiInput
        v-model="email"
        label="Email"
        type="email"
        name="email"
        autocomplete="email"
        placeholder="prenom.nom@etud.univ-pau.fr"
        required
      />
      <UiInput
        v-model="password"
        label="Mot de passe"
        type="password"
        name="password"
        autocomplete="current-password"
        required
      />
      <RouterLink :to="{ name: 'forgot-password' }" class="forgot"
        >Mot de passe oublié ?</RouterLink
      >

      <UiButton type="submit" size="lg" :loading="submitting" :disabled="!email || !password">
        {{ submitting ? 'Connexion…' : 'Se connecter' }}
      </UiButton>

      <p class="footer">
        Pas encore de compte ?
        <RouterLink :to="{ name: 'register', query: route.query }">Créer un compte</RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
.notice {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius);
  background: var(--color-surface-muted);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.auth-form {
  display: grid;
  gap: 18px;
}

.title {
  margin: 0;
  font-size: clamp(2.5rem, 5vw, 3.25rem);
  line-height: 1;
  letter-spacing: -0.035em;
}

.serif {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 500;
  color: var(--color-primary);
}

.error {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--text-sm);
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

@media (max-width: 480px) {
  .row {
    grid-template-columns: 1fr;
  }
}

.forgot {
  justify-self: end;
  margin-top: -8px;
  color: var(--color-primary);
  font-size: var(--text-sm);
  font-weight: 600;
}

.footer {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.9375rem;
}

.footer a {
  color: var(--color-primary);
  font-weight: 600;
}
</style>
