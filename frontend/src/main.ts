import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/fraunces/wght-italic.css'
import './assets/main.css'
import './assets/backoffice.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { initTheme } from './composables/useTheme'
import router from './router'
import { useAuthStore } from './stores/auth'

initTheme()

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Created before the first API call, so every request carries the saved token
const auth = useAuthStore()
// A token that expired while the tab was closed logs the user out (401 -> logout)
auth.refreshUser().catch(() => {})

app.mount('#app')
