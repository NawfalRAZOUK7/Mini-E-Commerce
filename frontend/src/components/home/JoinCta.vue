<script setup lang="ts">
import UiButton from '@/components/ui/UiButton.vue'
</script>

<template>
  <section class="cta" aria-labelledby="cta-title">
    <div class="container">
      <h2 id="cta-title" class="cta__title">Ton asso n’est pas encore là ?</h2>
      <p class="cta__lead">
        Ouvre ta boutique en quelques minutes : produits, commandes et retraits, tout au même
        endroit.
      </p>
      <UiButton href="https://www.linkedin.com/in/nawfal-razouk" variant="ink" size="lg">
        Nous contacter
      </UiButton>
    </div>
  </section>
</template>

<style scoped>
.cta {
  padding-block: 120px;
  background: var(--color-accent);
  color: var(--color-ink);
  text-align: center;
}

.cta__title {
  max-width: 820px;
  margin: 0 auto;
  font-size: clamp(2.5rem, 6vw, 4.75rem);
  letter-spacing: -0.04em;
  line-height: 1;
}

.cta__lead {
  max-width: 520px;
  margin: var(--space-5) auto 36px;
  font-size: var(--text-lg);
}
</style>
