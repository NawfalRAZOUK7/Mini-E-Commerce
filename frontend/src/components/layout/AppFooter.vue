<script setup lang="ts">
import AppLogo from '@/components/AppLogo.vue'
</script>

<template>
  <footer class="footer">
    <div class="container footer__inner">
      <RouterLink :to="{ name: 'home' }" class="footer__brand">
        <AppLogo :size="28" />
        Mini E-Commerce
      </RouterLink>
      <p>Projet DevOps, M1 SIGLIS, Université de Pau et des Pays de l’Adour</p>
      <p>Paiement simulé : aucune somme n’est débitée.</p>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  padding-block: 40px;
  border-top: 1px solid var(--color-border);
  color: var(--color-muted);
  font-size: 0.85rem;
}

.footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3) var(--space-5);
}

.footer__inner p {
  margin: 0;
}

.footer__brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text);
  font-family: var(--font-heading);
  font-weight: 700;
  text-decoration: none;
}
</style>
