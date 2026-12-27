<script setup lang="ts">
/**
 * #113: the page of the link received by email. The secret is after "#" in the
 * link (never sent to a server); it is read once, then taken out of the address.
 */
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { resetPassword } from '@/api/account'
import { ApiError } from '@/api/http'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import { UiButton, UiInput } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

/** Same rules as at sign-up (bcrypt only uses 72 bytes). */
const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const token = ref(new URLSearchParams(route.hash.slice(1)).get('token') ?? '')
const password = ref('')
const confirm = ref('')
const error = ref<string | null>(null)
/** The link is unknown, used or expired: only a new one can help. */
const expired = ref(false)
const submitting = ref(false)

onMounted(() => {
  // The secret leaves the address bar and the history of the browser
  if (route.hash) void router.replace({ hash: '' })
})

function problem(): string | null {
  if (password.value.length < PASSWORD_MIN) {
    return `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`
  }
  if (password.value.length > PASSWORD_MAX) {
    return `Le mot de passe doit faire au plus ${PASSWORD_MAX} caractères.`
  }
  if (password.value !== confirm.value) return 'Les deux mots de passe sont différents.'
  return null
}

async function submit(): Promise<void> {
  error.value = problem()
  if (error.value) return
  submitting.value = true
  try {
    await resetPassword(token.value, password.value)
    // Every session of the account has ended, this browser's too
    auth.logout()
    await router.replace({ name: 'login', query: { reset: '1' } })
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      expired.value = true
    } else {
      error.value =
        e instanceof ApiError && e.status === 429
          ? 'Trop de tentatives. Réessaie dans une minute.'
          : e instanceof ApiError && e.status === 0
            ? e.message
            : 'Le changement a échoué. Réessaie.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthLayout>
    <div v-if="!token || expired" class="auth-form">
      <h1 class="title">Lien <span class="serif">expiré.</span></h1>
      <p role="alert" class="notice">
        Ce lien ne marche plus : il a déjà servi, un lien plus récent l’a remplacé, ou ses 30
        minutes sont passées.
      </p>
      <p class="footer">
        <RouterLink :to="{ name: 'forgot-password' }">Recevoir un nouveau lien</RouterLink>
      </p>
    </div>

    <form v-else class="auth-form" novalidate @submit.prevent="submit">
      <h1 class="title">Nouveau <span class="serif">mot de passe.</span></h1>
      <p class="lead">
        Tu seras déconnecté de tous tes appareils, puis tu te connecteras avec lui.
      </p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <UiInput
        v-model="password"
        label="Nouveau mot de passe"
        :hint="`Au moins ${PASSWORD_MIN} caractères.`"
        type="password"
        name="newPassword"
        autocomplete="new-password"
        required
      />
      <UiInput
        v-model="confirm"
        label="Confirme le mot de passe"
        type="password"
        name="confirmPassword"
        autocomplete="new-password"
        required
      />
      <UiButton type="submit" size="lg" :loading="submitting">Changer mon mot de passe</UiButton>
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
