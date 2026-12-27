<script setup lang="ts">
/** #113: I forgot my password: a link to choose a new one comes by email. */
import { ref } from 'vue'

import { requestPasswordReset } from '@/api/account'
import { ApiError } from '@/api/http'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import { UiButton, UiInput } from '@/components/ui'

const email = ref('')
const sent = ref(false)
const error = ref<string | null>(null)
const submitting = ref(false)

async function submit(): Promise<void> {
  error.value = null
  submitting.value = true
  try {
    await requestPasswordReset(email.value.trim())
    sent.value = true
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 400
        ? 'Cet email n’est pas valide.'
        : e instanceof ApiError && e.status === 429
          ? 'Trop de tentatives. Réessaie dans une minute.'
          : e instanceof ApiError && e.status === 0
            ? e.message
            : 'L’envoi a échoué. Réessaie.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <form class="auth-form" novalidate @submit.prevent="submit">
      <h1 class="title">Mot de passe <span class="serif">oublié ?</span></h1>

      <!-- The same message whether an account uses this email or not -->
      <p v-if="sent" role="status" class="notice">
        Si un compte utilise <strong>{{ email.trim() }}</strong>, un email avec un lien vient de
        partir. Le lien marche 30 minutes. Pense à regarder dans les spams.
      </p>
      <template v-else>
        <p class="lead">
          Tape l’email de ton compte : on t’envoie un lien pour en choisir un nouveau.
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
        <UiButton type="submit" size="lg" :loading="submitting" :disabled="!email.trim()">
          Recevoir un lien
        </UiButton>
      </template>

      <p class="footer">
        <RouterLink :to="{ name: 'login' }">Retour à la connexion</RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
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

.lead {
  margin: 0;
  color: var(--color-muted);
  line-height: 1.5;
}

.notice {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius);
  background: var(--color-surface-muted);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.error {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--text-sm);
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
