<script setup lang="ts">
/**
 * Frame of the login and register pages: a lime panel of campus products on one side,
 * the form (default slot) on the other. On small screens the panel becomes a banner.
 */
import ProductArt from '@/components/ProductArt.vue'
import type { ProductArtKind } from '@/utils/productArt'

/** Position (left/top in %), rotation and width of each drawing on the panel. */
const ITEMS: { kind: ProductArtKind; left: number; top: number; turn: number; width: number }[] = [
  { kind: 'sweat', left: 8, top: 12, turn: -12, width: 26 },
  { kind: 'ticket', left: 58, top: 8, turn: 10, width: 28 },
  { kind: 'mug', left: 12, top: 48, turn: 8, width: 22 },
  { kind: 'cap', left: 60, top: 44, turn: -10, width: 26 },
  { kind: 'sticker', left: 40, top: 28, turn: 0, width: 16 },
]
</script>

<template>
  <section class="auth">
    <div class="auth__panel" aria-hidden="true">
      <div
        v-for="item in ITEMS"
        :key="item.kind"
        class="auth__item"
        :class="{ 'auth__item--low': item.top > 40 }"
        :style="{
          left: `${item.left}%`,
          top: `${item.top}%`,
          width: `${item.width}%`,
          transform: `rotate(${item.turn}deg)`,
        }"
      >
        <ProductArt :kind="item.kind" />
      </div>
      <p class="auth__slogan">
        Toutes tes assos.<br /><span class="auth__slogan-serif">Un seul compte.</span>
      </p>
    </div>

    <div class="auth__form">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.auth {
  padding: var(--space-6) 0 var(--space-7);
  display: flex;
  flex-wrap: wrap;
  gap: 40px;
  align-items: stretch;
}

.auth__panel {
  /* The drawings keep their dark ink on the lime background in both themes */
  --art-ink-override: #0b1020;

  position: relative;
  flex: 1 1 460px;
  min-height: 560px;
  overflow: hidden;
  border-radius: 36px;
  background: var(--color-lime);
}

.auth__item {
  position: absolute;
  aspect-ratio: 1;
}

.auth__slogan {
  position: absolute;
  left: 36px;
  right: 36px;
  bottom: 32px;
  margin: 0;
  color: #0b1020;
  font-family: var(--font-heading);
  font-size: clamp(1.6rem, 3vw, 2.125rem);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.auth__slogan-serif {
  font-family: var(--font-serif);
  font-style: italic;
  font-weight: 500;
  color: #2b4bff;
}

.auth__form {
  flex: 1 1 420px;
  align-self: center;
  max-width: 480px;
}

/* The form comes first on phones: the panel shrinks to a banner under it */
@media (max-width: 920px) {
  .auth__panel {
    order: 1;
    min-height: 260px;
  }

  .auth__form {
    max-width: none;
  }

  /* Only the top row stays on the banner, the slogan takes the bottom */
  .auth__item--low {
    display: none;
  }
}
</style>
