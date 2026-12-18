<script setup lang="ts">
/** The person behind the shop. The photo slot shows initials until a photo is added. */
import UiButton from '@/components/ui/UiButton.vue'

const stack = ['NestJS', 'Vue 3', 'MySQL', 'Docker', 'GitHub Actions', 'Prometheus · Grafana']
</script>

<template>
  <section class="creator" aria-labelledby="creator-title">
    <div class="container creator__inner">
      <div class="creator__photo" aria-hidden="true">N</div>
      <div class="creator__text">
        <p class="creator__eyebrow">Le créateur</p>
        <h2 id="creator-title" class="creator__title">
          Salut, moi c’est <em class="creator__name">Nawfal</em>.
        </h2>
        <p class="creator__lead">
          Ingénieur en génie informatique, étudiant en M1 SIGLIS à l’UPPA. J’ai conçu et construit
          cette plateforme de bout en bout : API NestJS, interface Vue, MySQL, Docker, CI/CD et
          monitoring.
        </p>
        <ul class="creator__stack" aria-label="Technologies du projet">
          <li v-for="tech in stack" :key="tech">{{ tech }}</li>
        </ul>
        <UiButton href="https://www.linkedin.com/in/nawfal-razouk" variant="secondary">
          Me suivre sur LinkedIn →
        </UiButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.creator {
  padding-block: 110px;
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.creator__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 56px;
}

.creator__photo {
  flex: 1 1 280px;
  max-width: 380px;
  aspect-ratio: 4 / 5;
  display: grid;
  place-items: center;
  border-radius: 32px;
  background: rgb(255 255 255 / 12%);
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 8rem;
}

.creator__text {
  flex: 999 1 420px;
  min-width: 0;
}

.creator__eyebrow {
  margin: 0 0 var(--space-4);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.creator__title {
  margin: 0;
  font-size: clamp(2.25rem, 4.5vw, 3.25rem);
  letter-spacing: -0.03em;
  line-height: 1.02;
}

.creator__name {
  font-family: var(--font-serif);
  font-weight: 500;
}

.creator__lead {
  max-width: 560px;
  margin: var(--space-5) 0 0;
  font-size: var(--text-lg);
  line-height: 1.65;
}

.creator__stack {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 28px 0 36px;
  padding: 0;
  list-style: none;
}

.creator__stack li {
  padding: 8px 14px;
  border: 1px solid currentcolor;
  border-radius: var(--radius-pill);
  font-size: var(--text-sm);
}
</style>
