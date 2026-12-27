<script setup lang="ts">
/**
 * #119: the pickup code of a READY order, as a QR code the association scans.
 * #123: for an order of tickets, it is the ticket shown at the entrance.
 */
import { ref, watchEffect } from 'vue'
import QRCode from 'qrcode'

import type { ProductEvent } from '@/api/types'
import { formatEventDate } from '@/utils/event'

const props = defineProps<{
  code: string
  place?: string | null
  /** #123: the event of an order of tickets. */
  event?: ProductEvent | null
}>()

/** SVG drawn by the library from the code only (letters and digits): safe to insert. */
const svg = ref('')

watchEffect(async () => {
  try {
    svg.value = await QRCode.toString(props.code, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      color: { dark: '#0b1020', light: '#ffffff' },
    })
  } catch {
    // Without the drawing the code below is still there, to be typed
    svg.value = ''
  }
})
</script>

<template>
  <section class="pickup" aria-label="Retrait de la commande">
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-if="svg" class="pickup__qr" role="img" :aria-label="`QR code ${code}`" v-html="svg" />
    <div v-if="event" class="pickup__text">
      <p class="pickup__title">Ton billet</p>
      <p class="pickup__hint">
        {{ formatEventDate(event.startsAt) }} · {{ event.place }}.<br />
        Montre ce QR code à l’entrée, ou donne ce code :
      </p>
      <p class="pickup__code">{{ code.slice(0, 3) }} {{ code.slice(3) }}</p>
    </div>
    <div v-else class="pickup__text">
      <p class="pickup__title">Ta commande est prête</p>
      <p class="pickup__hint">
        Montre ce QR code à l’association<template v-if="place"> ({{ place }})</template>, ou
        donne-lui ce code :
      </p>
      <p class="pickup__code">{{ code.slice(0, 3) }} {{ code.slice(3) }}</p>
    </div>
  </section>
</template>

<style scoped>
.pickup {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  margin: var(--space-4) 0;
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  background: var(--color-lime);
  color: var(--color-ink);
}

.pickup__qr {
  width: 132px;
  height: 132px;
  flex-shrink: 0;
  padding: 6px;
  border-radius: 14px;
  background: #fff;
}

.pickup__qr :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.pickup__title {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 700;
  font-size: 1.125rem;
}

.pickup__hint {
  margin: var(--space-1) 0 var(--space-2);
  font-size: var(--text-sm);
}

.pickup__code {
  margin: 0;
  font-family: var(--font-heading);
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

@media (max-width: 480px) {
  .pickup {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
