<script setup lang="ts">
import { RouterView } from 'vue-router'

import AppFooter from '@/components/layout/AppFooter.vue'
import AppHeader from '@/components/layout/AppHeader.vue'
</script>

<template>
  <a href="#main" class="skip-link">Aller au contenu</a>
  <AppHeader />
  <main id="main" class="container main">
    <RouterView />
  </main>
  <AppFooter />
</template>

<style scoped>
.main {
  flex: 1;
  padding-block: var(--space-5);
}
</style>
