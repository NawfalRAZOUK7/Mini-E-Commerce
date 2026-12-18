<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'

import AppFooter from '@/components/layout/AppFooter.vue'
import AppHeader from '@/components/layout/AppHeader.vue'

const route = useRoute()
</script>

<template>
  <a href="#main" class="skip-link">Aller au contenu</a>
  <AppHeader />
  <main id="main" class="main" :class="route.meta.fullBleed ? 'main--full' : 'container'">
    <RouterView />
  </main>
  <AppFooter />
</template>

<style scoped>
.main {
  flex: 1;
  padding-block: var(--space-5);
}

.main--full {
  padding-block: 0;
}
</style>
