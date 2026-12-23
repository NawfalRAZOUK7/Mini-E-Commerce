<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { ApiError } from '@/api/http'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import { UiButton, UiInput } from '@/components/ui'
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
    } else if (e instanceof ApiError && e.status === 429) {
      error.value = 'Trop de tentatives. Réessaie dans une minute.'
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
  <AuthLayout>
    <form class="auth-form" novalidate @submit.prevent="submit">
      <h1 class="title">Rejoins <span class="serif">le campus.</span></h1>

      <p v-if="error" role="alert" class="error">{{ error }}</p>

      <div class="row">
        <UiInput
          v-model="form.firstName"
          label="Prénom"
          name="firstName"
          autocomplete="given-name"
          placeholder="Alice"
          required
        />
        <UiInput
          v-model="form.lastName"
          label="Nom"
          name="lastName"
          autocomplete="family-name"
          placeholder="Martin"
          required
        />
      </div>
      <UiInput
        v-model="form.email"
        label="Email"
        type="email"
        name="email"
        autocomplete="email"
        placeholder="prenom.nom@etud.univ-pau.fr"
        required
      />
      <UiInput
        v-model="form.password"
        label="Mot de passe"
        type="password"
        name="password"
        autocomplete="new-password"
        :hint="`Au moins ${PASSWORD_MIN} caractères.`"
        required
      />
      <UiInput
        v-model="form.confirm"
        label="Confirmer le mot de passe"
        type="password"
        name="confirm"
        autocomplete="new-password"
        required
      />

      <UiButton type="submit" size="lg" :loading="submitting">
        {{ submitting ? 'Création…' : 'Créer mon compte' }}
      </UiButton>

      <p class="footer">
        Déjà inscrit ?
        <RouterLink :to="{ name: 'login', query: route.query }">Se connecter</RouterLink>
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
