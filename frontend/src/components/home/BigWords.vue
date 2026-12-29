<template>
  <!-- Decorative (WCAG 1.4.3, incidental text): skipped by the contrast checks of #114 -->
  <section class="words" aria-hidden="true" data-decorative>
    <div class="words__line words__line--outline">ASSOS · CAMPUS · ASSOS · CAMPUS · ASSOS</div>
    <div class="words__line words__line--solid">CRÉATIF · DYNAMIQUE · CRÉATIF · DYNAMIQUE</div>
  </section>
</template>

<style scoped>
/* Giant words sliding in opposite directions with the scroll (decorative) */
.words {
  overflow: hidden;
  padding-top: 72px;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: clamp(4rem, 12vw, 10.5rem);
  line-height: 0.9;
  letter-spacing: -0.05em;
  white-space: nowrap;
}

.words__line {
  width: max-content;
}

.words__line--outline {
  color: transparent;
  -webkit-text-stroke: 2px var(--color-primary);
  opacity: 0.35;
}

.words__line--solid {
  color: var(--color-text);
  opacity: 0.08;
}

@keyframes slide-left {
  to {
    transform: translateX(-35%);
  }
}

@keyframes slide-right {
  from {
    transform: translateX(-35%);
  }
}

@supports (animation-timeline: view()) {
  .words__line--outline {
    animation: slide-left linear both;
    animation-timeline: view();
  }

  .words__line--solid {
    animation: slide-right linear both;
    animation-timeline: view();
  }
}

@media (prefers-reduced-motion: reduce) {
  .words__line {
    animation: none;
  }
}
</style>
