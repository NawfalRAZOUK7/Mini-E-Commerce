<script setup lang="ts">
/**
 * #84, #92: revenue per day, one bar per day. A single series in the brand
 * color (no legend), a recessive grid, a tooltip on hover or focus, and the
 * same numbers in a table for screen readers and printing.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { DailyStats } from '@/api/stats'
import { formatPrice } from '@/utils/format'

const props = defineProps<{ daily: DailyStats[] }>()

const HEIGHT = 220
const PAD = { top: 12, right: 8, bottom: 26, left: 56 }
const plotH = HEIGHT - PAD.top - PAD.bottom

/**
 * The drawing is as wide as its box, in pixels: the text keeps its size on a
 * phone instead of shrinking with a fixed viewBox.
 */
const plot = ref<HTMLElement | null>(null)
const width = ref(720)
const plotW = computed(() => width.value - PAD.left - PAD.right)
let observer: ResizeObserver | undefined
onMounted(() => {
  if (!plot.value || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => {
    const next = Math.max(280, Math.round(entry?.contentRect.width ?? 0))
    // In the next frame, and only on a real change: redrawing inside the
    // callback would trigger the observer again ("ResizeObserver loop")
    if (next !== width.value) requestAnimationFrame(() => (width.value = next))
  })
  observer.observe(plot.value)
})
onBeforeUnmount(() => observer?.disconnect())

const dayLabel = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const label = (date: string) => dayLabel.format(new Date(`${date}T00:00:00Z`))

/** A round top for the axis: 1, 2 or 5 times a power of ten. */
function niceMax(value: number): number {
  if (value <= 0) return 10
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find((s) => s * power >= value) ?? 10
  return step * power
}

const max = computed(() => niceMax(Math.max(...props.daily.map((d) => d.revenue), 0)))
const ticks = computed(() => [0, 0.5, 1].map((f) => f * max.value))
const y = (value: number) => PAD.top + plotH - (value / max.value) * plotH

const slot = computed(() => plotW.value / Math.max(props.daily.length, 1))
/** Thin bars with a 2px gap; never wider than 24px. */
const barWidth = computed(() => Math.max(1, Math.min(24, slot.value - 2)))

const bars = computed(() =>
  props.daily.map((d, i) => {
    const height = d.revenue > 0 ? Math.max(2, (d.revenue / max.value) * plotH) : 0
    const x = PAD.left + i * slot.value + (slot.value - barWidth.value) / 2
    return { ...d, x, width: barWidth.value, height, top: PAD.top + plotH - height }
  }),
)

/** A label every few days so they never collide (one per 80px at most). */
const labelEvery = computed(() =>
  Math.max(1, Math.ceil(props.daily.length / Math.max(1, Math.floor(plotW.value / 80)))),
)

const active = ref<number | null>(null)
watch(
  () => props.daily,
  () => (active.value = null),
)
const tip = computed(() => {
  // Another period may have fewer days than the index under the mouse
  const bar = active.value === null ? undefined : bars.value[active.value]
  if (!bar) return null
  const at = (bar.x + bar.width / 2) / width.value
  // Near an edge, the tooltip opens towards the inside so it never overflows
  const shift = at > 0.8 ? '-100%' : at < 0.2 ? '0%' : '-50%'
  return { ...bar, left: `${at * 100}%`, shift }
})

/** A bar rounded only at its top (4px), flat on the baseline. */
function barPath(b: { x: number; top: number; width: number; height: number }): string {
  const r = Math.min(4, b.width / 2, b.height)
  const bottom = b.top + b.height
  return [
    `M${b.x},${bottom}`,
    `V${b.top + r}`,
    `Q${b.x},${b.top} ${b.x + r},${b.top}`,
    `H${b.x + b.width - r}`,
    `Q${b.x + b.width},${b.top} ${b.x + b.width},${b.top + r}`,
    `V${bottom}`,
    'Z',
  ].join(' ')
}
</script>

<template>
  <figure class="chart">
    <div ref="plot" class="chart__plot">
      <svg
        :viewBox="`0 0 ${width} ${HEIGHT}`"
        role="img"
        aria-label="Chiffre d’affaires par jour (détail dans le tableau ci-dessous)"
        @mouseleave="active = null"
      >
        <g class="chart__grid">
          <template v-for="tick in ticks" :key="tick">
            <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(tick)" :y2="y(tick)" />
            <text :x="PAD.left - 8" :y="y(tick)" text-anchor="end" dominant-baseline="middle">
              {{ formatPrice(tick).replace(',00', '') }}
            </text>
          </template>
        </g>
        <g>
          <template v-for="(b, i) in bars" :key="b.date">
            <path
              v-if="b.height > 0"
              :d="barPath(b)"
              class="chart__bar"
              :class="{ 'chart__bar--active': active === i }"
            />
            <!-- Hit target: the whole column, bigger than the bar -->
            <rect
              :x="PAD.left + i * slot"
              :y="PAD.top"
              :width="slot"
              :height="plotH"
              class="chart__hit"
              role="img"
              tabindex="0"
              :aria-label="`${label(b.date)} : ${formatPrice(b.revenue)}, ${b.orders} commande(s)`"
              @mouseenter="active = i"
              @focus="active = i"
              @blur="active = null"
            />
            <text
              v-if="i % labelEvery === 0"
              :x="PAD.left + i * slot + slot / 2"
              :y="HEIGHT - 8"
              text-anchor="middle"
              class="chart__label"
            >
              {{ label(b.date) }}
            </text>
          </template>
        </g>
      </svg>
      <div
        v-if="tip"
        class="chart__tip"
        role="status"
        :style="{
          left: tip.left,
          top: `${(tip.top / HEIGHT) * 100}%`,
          transform: `translate(${tip.shift}, calc(-100% - 8px))`,
        }"
      >
        <strong>{{ label(tip.date) }}</strong>
        <span>{{ formatPrice(tip.revenue) }}</span>
        <span>{{ tip.orders }} commande{{ tip.orders > 1 ? 's' : '' }}</span>
      </div>
    </div>

    <details class="chart__table">
      <summary>Voir le tableau</summary>
      <table class="bo-table">
        <thead>
          <tr>
            <th scope="col">Jour</th>
            <th scope="col" class="num">Commandes</th>
            <th scope="col" class="num">Chiffre d’affaires</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in daily" :key="d.date">
            <td>{{ label(d.date) }}</td>
            <td class="num">{{ d.orders }}</td>
            <td class="num">{{ formatPrice(d.revenue) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </figure>
</template>

<style scoped>
.chart {
  margin: 0;
}

.chart__plot {
  position: relative;
}

svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.chart__grid line {
  stroke: var(--color-border);
  stroke-width: 1;
}

.chart__grid text,
.chart__label {
  fill: var(--color-muted);
  font-size: 12px;
}

.chart__bar {
  fill: var(--color-primary);
}

.chart__bar--active {
  fill: var(--color-primary-dark);
}

.chart__hit {
  fill: transparent;
  outline: none;
}

.chart__hit:focus-visible {
  stroke: var(--color-ink);
  stroke-width: 2;
}

.chart__tip {
  position: absolute;
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.12);
  color: var(--color-text);
  font-size: var(--text-sm);
  white-space: nowrap;
  pointer-events: none;
}

.chart__table {
  margin-top: var(--space-3);
  font-size: var(--text-sm);
}

.chart__table summary {
  cursor: pointer;
  color: var(--color-primary);
  font-weight: 600;
}
</style>
