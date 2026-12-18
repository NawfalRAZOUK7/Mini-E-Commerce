<script setup lang="ts">
/**
 * Hero of the home page: campus products float around the bag, then drop into it while the
 * visitor scrolls (CSS scroll-driven animation). Browsers without it, and visitors who prefer
 * reduced motion, see the products resting around the bag.
 */
import ProductArt from '@/components/ProductArt.vue'
import UiButton from '@/components/ui/UiButton.vue'
import type { ProductArtKind } from '@/utils/productArt'

interface FlyingItem {
  kind: ProductArtKind
  width: number
  height: number
  /** Start: offset from the bag (x in vw so it follows the screen width), rotation */
  x: string
  y: string
  r: string
  /** End: place inside the bag, final rotation, delay in the scroll range */
  ix: string
  iy: string
  fr: string
  delay: string
}

const items: FlyingItem[] = [
  {
    kind: 'sweat',
    width: 190,
    height: 165,
    x: '-33vw',
    y: '-100px',
    r: '-14deg',
    ix: '-70px',
    iy: '70px',
    fr: '-6deg',
    delay: '0%',
  },
  {
    kind: 'ticket',
    width: 200,
    height: 118,
    x: '31vw',
    y: '-90px',
    r: '12deg',
    ix: '60px',
    iy: '40px',
    fr: '8deg',
    delay: '9%',
  },
  {
    kind: 'mug',
    width: 150,
    height: 128,
    x: '-30vw',
    y: '170px',
    r: '10deg',
    ix: '-30px',
    iy: '90px',
    fr: '0deg',
    delay: '18%',
  },
  {
    kind: 'cap',
    width: 170,
    height: 117,
    x: '30vw',
    y: '190px',
    r: '-12deg',
    ix: '40px',
    iy: '80px',
    fr: '-4deg',
    delay: '27%',
  },
  {
    kind: 'sticker',
    width: 90,
    height: 90,
    x: '-19vw',
    y: '-110px',
    r: '-8deg',
    ix: '-100px',
    iy: '35px',
    fr: '10deg',
    delay: '36%',
  },
  {
    kind: 'tote',
    width: 110,
    height: 128,
    x: '19vw',
    y: '-110px',
    r: '6deg',
    ix: '90px',
    iy: '75px',
    fr: '4deg',
    delay: '45%',
  },
  {
    kind: 'bottle',
    width: 56,
    height: 128,
    x: '-17vw',
    y: '60px',
    r: '18deg',
    ix: '10px',
    iy: '60px',
    fr: '-10deg',
    delay: '54%',
  },
]
</script>

<template>
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero__stage">
      <div class="hero__text">
        <p class="hero__eyebrow">La boutique des associations de l’UPPA</p>
        <h1 id="hero-title" class="hero__title">
          Tout le campus, <em class="serif">dans ton sac</em>.
        </h1>
        <p class="hero__lead">
          Sweats du BDE, places de gala, goodies du club ciné : commande en ligne, retire sur le
          campus.
        </p>
        <UiButton :to="{ name: 'catalog' }" size="lg">Explorer le catalogue →</UiButton>
      </div>

      <div class="hero__bag" aria-hidden="true">
        <svg class="bag bag--handle" viewBox="0 -40 380 370">
          <path
            d="M120 90V64a70 70 0 0 1 140 0v26"
            fill="none"
            stroke="currentColor"
            stroke-width="14"
            stroke-linecap="round"
          />
        </svg>
        <div
          v-for="item in items"
          :key="item.kind"
          class="item"
          :style="{
            '--x': item.x,
            '--y': item.y,
            '--r': item.r,
            '--ix': item.ix,
            '--iy': item.iy,
            '--fr': item.fr,
            '--d': item.delay,
            width: `${item.width}px`,
            height: `${item.height}px`,
            left: `${-item.width / 2}px`,
            top: `${-item.height / 2}px`,
          }"
        >
          <ProductArt :kind="item.kind" />
        </div>
        <svg class="bag" viewBox="0 -40 380 370">
          <path
            d="M30 90h320l-22 222a20 20 0 0 1-20 18H72a20 20 0 0 1-20-18z"
            fill="var(--color-primary)"
          />
          <path d="M30 90h320l-6 50H36z" fill="var(--color-ink)" opacity=".18" />
          <path
            d="M190 168l14 29 32 5-23 22 5 32-28-15-28 15 5-32-23-22 32-5z"
            fill="var(--color-accent)"
          />
        </svg>
      </div>

      <p class="hero__hint" aria-hidden="true">Scrolle pour remplir ton sac ↓</p>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  height: 1500px;
  view-timeline-name: --hero;
}

.hero__stage {
  position: sticky;
  top: var(--header-height);
  height: min(840px, calc(100vh - var(--header-height)));
  min-height: 520px;
  overflow: hidden;
}

.hero__text {
  position: absolute;
  inset: 48px 0 auto;
  z-index: 2;
  padding-inline: var(--space-4);
  text-align: center;
}

.hero__eyebrow {
  margin: 0 0 var(--space-3);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-primary);
}

.hero__title {
  max-width: 900px;
  margin: 0 auto;
  font-size: clamp(2.6rem, 6.4vw, 5.25rem);
  line-height: 0.98;
  letter-spacing: -0.04em;
}

.hero__lead {
  max-width: 520px;
  margin: var(--space-5) auto var(--space-5);
  font-size: var(--text-lg);
  color: var(--color-muted);
}

.hero__bag {
  /* Anchored from the bottom so the bag stays whole on short screens */
  position: absolute;
  left: 50%;
  bottom: 330px;
  width: 0;
  height: 0;
  color: var(--color-text);
  /* The products float on the page background: draw their dark parts in the text colour */
  --art-ink-override: var(--color-text);
}

.bag {
  position: absolute;
  left: -190px;
  top: -80px;
  width: 380px;
  height: 370px;
}

.item {
  position: absolute;
  transform: translate(var(--x), var(--y)) rotate(var(--r));
}

.hero__hint {
  position: absolute;
  inset: auto 0 8px;
  margin: 0;
  text-align: center;
  font-size: 0.8rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-muted);
}

@keyframes gather {
  55% {
    transform: translate(var(--ix), -110px) rotate(0deg) scale(0.5);
  }

  100% {
    transform: translate(var(--ix), var(--iy)) rotate(var(--fr)) scale(0.45);
  }
}

@supports (animation-timeline: view()) {
  .item {
    animation: gather linear both;
    animation-timeline: --hero;
    animation-range: contain var(--d) contain calc(var(--d) + 30%);
  }
}

/* Short screens (laptops with display scaling): smaller bag, tighter text */
@media (max-height: 820px) {
  .hero__text {
    top: 24px;
  }

  .hero__lead {
    margin-block: var(--space-3) var(--space-4);
  }

  .hero__bag {
    bottom: 240px;
    transform: scale(0.72);
  }
}

/* Phones: a shorter scene, smaller bag and products */
@media (max-width: 767px) {
  .hero {
    height: 1200px;
  }

  .hero__bag {
    bottom: 210px;
    transform: scale(0.62);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero {
    height: auto;
  }

  .hero__stage {
    position: relative;
    top: 0;
  }

  .item {
    animation: none;
  }

  .hero__hint {
    display: none;
  }
}
</style>
