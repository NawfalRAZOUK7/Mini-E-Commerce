<template>
  <footer class="footer">
    <div class="container">
      <p>Mini E-Commerce · Projet DevOps, M1 SIGLIS, Université de Pau et des Pays de l’Adour</p>
      <p class="footer__note">Paiement simulé : aucune somme n’est débitée.</p>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  margin-top: var(--space-6);
  padding-block: var(--space-4);
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-muted);
  font-size: 0.85rem;
}

.footer p {
  margin: 0;
}

.footer__note {
  margin-top: var(--space-1);
}
</style>
