<script setup lang="ts">
/**
 * My account: my name and my password (#87), and my GDPR rights (#124):
 * download my data, delete my account.
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { deleteMyAccount, exportMyData } from '@/api/account'
import { ApiError } from '@/api/http'
import PasswordForm from '@/components/account/PasswordForm.vue'
import ProfileForm from '@/components/account/ProfileForm.vue'
import { UiAlert, UiButton, UiInput } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { saveFile } from '@/utils/download'

const auth = useAuthStore()
const cart = useCartStore()
const router = useRouter()

const ROLE_LABELS = { CUSTOMER: 'Client', MANAGER: 'Membre d’association', ADMIN: 'Administrateur' }
const role = computed(() => (auth.user ? ROLE_LABELS[auth.user.role] : ''))
/** Staff accounts are removed by an admin (BR17). */
const isCustomer = computed(() => auth.user?.role === 'CUSTOMER')

const exporting = ref(false)
const exportError = ref<string | null>(null)

async function download(): Promise<void> {
  exporting.value = true
  exportError.value = null
  try {
    const day = new Date().toISOString().slice(0, 10)
    saveFile(await exportMyData(), `mes-donnees-${day}.json`)
  } catch (e) {
    exportError.value =
      e instanceof ApiError && e.status === 0 ? e.message : 'Le téléchargement a échoué.'
  } finally {
    exporting.value = false
  }
}

const password = ref('')
const confirmed = ref(false)
const deleting = ref(false)
const deleteError = ref<string | null>(null)

/** The API speaks English: the cases the customer can fix get a French message. */
function deleteMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return 'La suppression a échoué.'
  if (e.status === 400) return 'Le mot de passe n’est pas le bon.'
  if (e.status === 409) {
    return 'Tu as encore une commande en cours : annule-la ou retire-la avant de supprimer ton compte.'
  }
  if (e.status === 0) return e.message
  return 'La suppression a échoué.'
}

async function remove(): Promise<void> {
  if (!password.value || !confirmed.value) {
    deleteError.value = 'Tape ton mot de passe et coche la case pour confirmer.'
    return
  }
  deleting.value = true
  deleteError.value = null
  try {
    await deleteMyAccount(password.value)
    cart.clear()
    auth.logout()
    await router.replace({ name: 'login', query: { deleted: '1' } })
  } catch (e) {
    deleteError.value = deleteMessage(e)
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <section class="page">
    <header class="intro">
      <h1 class="intro__title">Mon <span class="serif">compte</span></h1>
    </header>

    <dl v-if="auth.user" class="panel profile">
      <div>
        <dt>Nom</dt>
        <dd>{{ auth.user.firstName }} {{ auth.user.lastName }}</dd>
      </div>
      <div>
        <dt>Email</dt>
        <dd>{{ auth.user.email }}</dd>
      </div>
      <div>
        <dt>Rôle</dt>
        <dd>{{ role }}</dd>
      </div>
    </dl>

    <section class="panel" aria-labelledby="profile-title">
      <h2 id="profile-title" class="panel__title">Mon profil</h2>
      <ProfileForm />
    </section>

    <section class="panel" aria-labelledby="password-title">
      <h2 id="password-title" class="panel__title">Mot de passe</h2>
      <PasswordForm />
    </section>

    <section class="panel" aria-labelledby="export-title">
      <h2 id="export-title" class="panel__title">Mes données</h2>
      <p class="panel__text">
        Télécharge tout ce que la plateforme garde sur toi (ton compte et tes commandes), dans un
        fichier JSON.
      </p>
      <UiAlert v-if="exportError" tone="danger">{{ exportError }}</UiAlert>
      <UiButton variant="secondary" :loading="exporting" @click="download">
        Télécharger mes données
      </UiButton>
    </section>

    <section class="panel panel--danger" aria-labelledby="delete-title">
      <h2 id="delete-title" class="panel__title">Supprimer mon compte</h2>
      <template v-if="isCustomer">
        <p class="panel__text">
          Ton nom, ton email et ton mot de passe sont effacés et tu ne pourras plus te connecter.
          Tes commandes passées restent chez les associations, sans tes données personnelles. C’est
          définitif.
        </p>
        <form class="delete" novalidate @submit.prevent="remove">
          <UiAlert v-if="deleteError" tone="danger">{{ deleteError }}</UiAlert>
          <UiInput
            v-model="password"
            label="Mot de passe"
            type="password"
            name="password"
            autocomplete="current-password"
          />
          <label class="delete__confirm">
            <input v-model="confirmed" type="checkbox" name="confirm" />
            Je comprends que mon compte sera supprimé définitivement.
          </label>
          <UiButton type="submit" variant="danger" :loading="deleting">
            Supprimer mon compte
          </UiButton>
        </form>
      </template>
      <p v-else class="panel__text">
        Un compte d’association ou d’administration est supprimé par un administrateur : demande-lui
        de changer ton rôle d’abord.
      </p>
    </section>
  </section>
</template>

<style scoped>
.page {
  max-width: 720px;
  padding: var(--space-6) 0 var(--space-7);
}

.intro__title {
  margin: 0 0 var(--space-6);
  font-size: clamp(2.5rem, 6vw, 3.75rem);
  line-height: 1;
  letter-spacing: -0.035em;
}

.serif {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 500;
  color: var(--color-primary);
}

.panel {
  margin: 0 0 var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}

.panel--danger {
  border-color: color-mix(in srgb, var(--color-danger) 40%, var(--color-border));
}

.panel__title {
  margin: 0 0 var(--space-2);
  font-size: 1.25rem;
}

.panel__text {
  margin: 0 0 var(--space-4);
  color: var(--color-muted);
  line-height: 1.55;
}

.profile {
  display: grid;
  gap: var(--space-3);
}

.profile div {
  display: flex;
  gap: var(--space-4);
}

.profile dt {
  width: 80px;
  flex-shrink: 0;
  color: var(--color-muted);
}

.profile dd {
  margin: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.delete {
  display: grid;
  gap: var(--space-4);
  justify-items: start;
}

.delete :deep(.ui-field) {
  width: 100%;
  max-width: 360px;
}

.delete__confirm {
  display: flex;
  gap: var(--space-2);
  align-items: flex-start;
  font-size: var(--text-sm);
}
</style>
