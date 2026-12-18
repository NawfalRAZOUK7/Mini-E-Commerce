<script setup lang="ts">
/** Flat illustration of a campus product (decorative: hidden from screen readers). */
import type { ProductArtKind } from '@/utils/productArt'

defineProps<{ kind: ProductArtKind }>()
</script>

<template>
  <svg
    v-if="kind === 'sweat'"
    class="art"
    viewBox="0 0 150 130"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M48 18c6 10 16 14 27 14s21-4 27-14l26 12 14 36-20 8-8-18v62H36V56l-8 18-20-8 14-36z"
      fill="#2b4bff"
    />
    <path d="M60 22c3 12 9 18 15 18s12-6 15-18" fill="none" stroke="#c6f45a" stroke-width="4" />
    <rect x="58" y="86" width="34" height="18" rx="4" fill="#1a33c9" />
    <text x="75" y="70" text-anchor="middle" class="art__text" font-size="16" fill="#fff">BDE</text>
  </svg>
  <svg
    v-else-if="kind === 'ticket'"
    class="art"
    viewBox="0 0 170 100"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M10 20h150v20a10 10 0 0 0 0 20v20H10V60a10 10 0 0 0 0-20z" fill="#ff6b4a" />
    <path d="M118 22v56" stroke="#fff" stroke-width="3" stroke-dasharray="5 5" />
    <text x="62" y="47" text-anchor="middle" class="art__text" font-size="20" fill="#0b1020">
      GALA
    </text>
    <text x="62" y="66" text-anchor="middle" font-size="11" fill="#0b1020">ADMIT ONE</text>
  </svg>
  <svg
    v-else-if="kind === 'mug'"
    class="art"
    viewBox="0 0 140 120"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M28 24h64v66a14 14 0 0 1-14 14H42a14 14 0 0 1-14-14z" fill="var(--art-ink)" />
    <path d="M92 40h10a16 16 0 0 1 0 32H92" fill="none" stroke="var(--art-ink)" stroke-width="10" />
    <text x="60" y="70" text-anchor="middle" class="art__text" font-size="16" fill="#c6f45a">
      UPPA
    </text>
  </svg>
  <svg
    v-else-if="kind === 'cap'"
    class="art"
    viewBox="0 0 160 110"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M30 70a50 46 0 0 1 100 0z" fill="#ff6b4a" />
    <path d="M20 70h130a8 8 0 0 1-8 12H44z" fill="var(--art-ink)" />
    <circle cx="80" cy="24" r="5" fill="var(--art-ink)" />
    <path d="M66 50l8 8 14-16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" />
  </svg>
  <svg
    v-else-if="kind === 'sticker'"
    class="art"
    viewBox="0 0 100 100"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="50" cy="50" r="46" fill="#fff" stroke="var(--art-ink)" stroke-width="4" />
    <path d="M50 22l8 17 18 3-13 13 3 18-16-9-16 9 3-18-13-13 18-3z" fill="#2b4bff" />
  </svg>
  <svg
    v-else-if="kind === 'bottle'"
    class="art"
    viewBox="0 0 70 160"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="22" y="6" width="26" height="18" rx="4" fill="var(--art-ink)" />
    <rect x="12" y="24" width="46" height="130" rx="18" fill="#7cc2a9" />
    <rect x="12" y="70" width="46" height="34" fill="var(--art-ink)" />
    <text x="35" y="92" text-anchor="middle" class="art__text" font-size="11" fill="#fff">BDS</text>
  </svg>
  <svg v-else class="art" viewBox="0 0 120 140" aria-hidden="true" focusable="false">
    <path d="M40 40V28a20 20 0 0 1 40 0v12" fill="none" stroke="var(--art-ink)" stroke-width="6" />
    <path d="M14 40h92l-6 96H20z" fill="#c6f45a" />
    <text x="60" y="96" text-anchor="middle" class="art__serif" font-size="22" fill="#0b1020">
      asso
    </text>
  </svg>
</template>

<style scoped>
.art {
  /* Dark parts of the drawings; a dark background can swap it for a light colour */
  --art-ink: var(--art-ink-override, #0b1020);

  display: block;
  width: 100%;
  height: 100%;
  font-family: var(--font-sans);
}

.art__text {
  font-family: var(--font-heading);
  font-weight: 700;
}

.art__serif {
  font-family: var(--font-serif);
  font-style: italic;
}
</style>
