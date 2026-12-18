<script setup lang="ts">
/**
 * "Trois marches": three steps of a staircase rise one by one while the section is pinned,
 * and the logo hops from step to step. On phones the steps are simply stacked.
 */
import AppLogo from '@/components/AppLogo.vue'

const steps = [
  {
    number: '01',
    title: 'Choisis',
    text: 'Parcours les produits de toutes les associations et remplis ton panier.',
  },
  {
    number: '02',
    title: 'Commande',
    text: 'Valide en un clic : chaque association reçoit sa partie de la commande.',
  },
  {
    number: '03',
    title: 'Retire',
    text: 'Ta commande est prête ? Tu passes la récupérer sur le campus.',
  },
]
</script>

<template>
  <section class="stairs" aria-labelledby="stairs-title">
    <div class="stairs__stage">
      <div class="container stairs__inner">
        <h2 id="stairs-title" class="stairs__title">
          Trois marches. <em class="serif">C’est tout.</em>
        </h2>
        <p class="stairs__lead">Du catalogue à ton sac, en montant une marche à la fois.</p>

        <ol class="steps">
          <li class="climber" aria-hidden="true"><AppLogo :size="60" /></li>
          <li
            v-for="(step, index) in steps"
            :key="step.number"
            class="step"
            :class="`step--${index + 1}`"
          >
            <span class="step__number" aria-hidden="true">
              {{ step.number }}
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </span>
            <h3 class="step__title">{{ step.title }}</h3>
            <p class="step__text">{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
.stairs {
  position: relative;
  height: 1500px;
  background: var(--color-surface-muted);
  view-timeline-name: --stairs;
}

.stairs__stage {
  position: sticky;
  top: var(--header-height);
  height: min(820px, calc(100vh - var(--header-height)));
  min-height: 560px;
  overflow: hidden;
  padding-top: 72px;
}

/* Short screens: lower steps so the whole staircase fits */
@media (max-height: 820px) and (min-width: 900px) {
  .stairs__stage {
    padding-top: 40px;
  }

  .step {
    padding-block: 24px 28px;
  }

  .steps {
    --s1: 190px;
    --s2: 250px;
    --s3: 310px;
  }

  .step__number {
    font-size: 3rem;
  }
}

.stairs__inner {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.stairs__title {
  margin: 0 0 var(--space-4);
  font-size: clamp(2.25rem, 4vw, 3rem);
  letter-spacing: -0.03em;
}

.stairs__lead {
  max-width: 460px;
  margin: 0;
  color: var(--color-muted);
}

.steps {
  /* Heights of the three steps; the climber lands on top of them */
  --s1: 240px;
  --s2: 320px;
  --s3: 400px;

  position: relative;
  display: flex;
  align-items: flex-end;
  margin: auto 0 0;
  padding: 0;
  list-style: none;
}

.step {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 32px 32px 40px;
  border-radius: 28px 28px 0 0;
}

.step--1 {
  min-height: var(--s1);
  background: var(--color-surface);
  color: var(--color-text);
}

.step--2 {
  min-height: var(--s2);
  background: var(--color-lime);
  color: var(--color-ink);
}

.step--3 {
  min-height: var(--s3);
  background: var(--color-accent);
  color: var(--color-ink);
}

.step__number {
  display: flex;
  align-items: center;
  gap: 14px;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 4rem;
  line-height: 1;
}

.step__title {
  margin: 8px 0 0;
  font-size: 1.6rem;
}

.step__text {
  max-width: 300px;
  margin: 0;
}

.climber {
  position: absolute;
  z-index: 2;
  left: 83%;
  bottom: calc(var(--s3) + 12px);
  width: 60px;
  height: 60px;
  margin-left: -30px;
}

@keyframes step-up {
  from {
    transform: translateY(105%);
  }
}

@keyframes climb {
  0%,
  45% {
    left: 16.6%;
    bottom: calc(var(--s1) + 12px);
    opacity: 0;
    transform: scale(0.4);
  }

  50% {
    left: 16.6%;
    bottom: calc(var(--s1) + 12px);
    opacity: 1;
    transform: scale(1);
  }

  58% {
    left: 33%;
    bottom: calc(var(--s2) + 60px);
  }

  64% {
    left: 50%;
    bottom: calc(var(--s2) + 12px);
  }

  72% {
    left: 66%;
    bottom: calc(var(--s3) + 60px);
  }

  78% {
    left: 83%;
    bottom: calc(var(--s3) + 12px);
    transform: rotate(0);
  }

  86% {
    transform: rotate(-12deg) scale(1.15);
  }

  100% {
    left: 83%;
    bottom: calc(var(--s3) + 12px);
    opacity: 1;
    transform: rotate(0) scale(1);
  }
}

@supports (animation-timeline: view()) {
  .step,
  .climber {
    animation-timeline: --stairs;
    animation-fill-mode: both;
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  .step {
    animation-name: step-up;
  }

  .step--1 {
    animation-range: contain 0% contain 18%;
  }

  .step--2 {
    animation-range: contain 14% contain 32%;
  }

  .step--3 {
    animation-range: contain 28% contain 46%;
  }

  .climber {
    animation-name: climb;
    animation-timing-function: linear;
    animation-range: contain 0% contain 100%;
  }
}

/* Phones and tablets: stacked steps, no pinning, no climber */
@media (max-width: 899px) {
  .stairs {
    height: auto;
  }

  .stairs__stage {
    position: relative;
    top: 0;
    height: auto;
    min-height: 0;
    padding-block: 72px;
  }

  .steps {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-3);
    margin-top: var(--space-6);
  }

  .step {
    flex: none;
    min-height: 0;
    border-radius: 24px;
    animation: none;
  }

  .climber {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stairs {
    height: auto;
  }

  .stairs__stage {
    position: relative;
    top: 0;
    padding-bottom: 0;
  }

  .step,
  .climber {
    animation: none;
  }

  .climber {
    display: none;
  }
}
</style>
