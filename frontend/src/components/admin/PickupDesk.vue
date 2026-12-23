<script setup lang="ts">
/**
 * #119: the association hands an order over: it types the code the customer shows,
 * or scans their QR code with the camera (browsers with BarcodeDetector, like Chrome
 * on Android). The API checks the code belongs to a READY order of the association.
 */
import { onBeforeUnmount, ref } from 'vue'

import { ApiError } from '@/api/http'
import { pickUpOrder } from '@/api/orders'
import type { Order } from '@/api/types'
import { UiAlert, UiButton } from '@/components/ui'

const emit = defineEmits<{ pickedUp: [order: Order] }>()

const code = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const done = ref<string | null>(null)

async function submit(): Promise<void> {
  const value = code.value.replace(/[\s-]/g, '').toUpperCase()
  if (value.length !== 6) {
    error.value = 'Le code de retrait a 6 caractères (ex. K7M 2QX).'
    return
  }
  busy.value = true
  error.value = null
  done.value = null
  try {
    const order = await pickUpOrder(value)
    done.value = `Commande n° ${order.id} remise au client.`
    code.value = ''
    emit('pickedUp', order)
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 404
        ? 'Aucune commande prête de ton association avec ce code.'
        : e instanceof ApiError && e.status === 0
          ? e.message
          : 'Le retrait n’a pas pu être enregistré.'
  } finally {
    busy.value = false
  }
}

/* Camera scan: only where the browser can read QR codes by itself. */
interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}
type DetectorClass = new (options: { formats: string[] }) => Detector
const BarcodeDetectorClass = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
const canScan = Boolean(BarcodeDetectorClass && navigator.mediaDevices?.getUserMedia)

const video = ref<HTMLVideoElement | null>(null)
const scanning = ref(false)
let stream: MediaStream | null = null
let timer: ReturnType<typeof setInterval> | undefined

function stopScan(): void {
  clearInterval(timer)
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
  scanning.value = false
}

async function startScan(): Promise<void> {
  if (!BarcodeDetectorClass) return
  error.value = null
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  } catch {
    error.value = 'La caméra n’est pas disponible : tape le code à la place.'
    return
  }
  scanning.value = true
  const detector = new BarcodeDetectorClass({ formats: ['qr_code'] })
  // Wait for the <video> to be shown, then look for a QR code a few times per second
  setTimeout(() => {
    if (!video.value || !stream) return
    video.value.srcObject = stream
    void video.value.play()
    timer = setInterval(async () => {
      if (!video.value) return
      const [found] = await detector.detect(video.value).catch(() => [])
      if (found) {
        stopScan()
        code.value = found.rawValue
        await submit()
      }
    }, 300)
  })
}

onBeforeUnmount(stopScan)
</script>

<template>
  <section class="bo-panel desk" aria-labelledby="desk-title">
    <h2 id="desk-title" class="bo-panel__title">Remettre une commande</h2>
    <p class="desk__lead">
      Le client montre le QR code de sa commande prête : scanne-le ou tape son code.
    </p>
    <form class="desk__form" novalidate @submit.prevent="submit">
      <label class="desk__field">
        <span class="sr-only">Code de retrait</span>
        <input
          v-model="code"
          name="pickupCode"
          class="ui-control desk__input"
          placeholder="K7M 2QX"
          autocomplete="off"
          autocapitalize="characters"
          maxlength="9"
        />
      </label>
      <UiButton type="submit" :loading="busy">Valider le retrait</UiButton>
      <UiButton v-if="canScan && !scanning" variant="secondary" @click="startScan">
        Scanner le QR code
      </UiButton>
      <UiButton v-if="scanning" variant="ghost" @click="stopScan">Arrêter la caméra</UiButton>
    </form>
    <video v-if="scanning" ref="video" class="desk__video" muted playsinline />
    <UiAlert v-if="error" tone="danger">{{ error }}</UiAlert>
    <UiAlert v-if="done" tone="success">{{ done }}</UiAlert>
  </section>
</template>

<style scoped>
.desk {
  padding-bottom: 20px;
}

.desk__lead {
  margin: 0;
  padding: 0 20px 12px;
  font-size: var(--text-sm);
  color: var(--color-muted);
}

.desk__form {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  padding: 0 20px;
}

.desk__input {
  width: 160px;
  font-family: var(--font-heading);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.desk__video {
  display: block;
  width: min(100% - 40px, 360px);
  margin: var(--space-3) 20px 0;
  border-radius: 16px;
  background: var(--color-ink);
}

.desk :deep(.ui-alert) {
  margin: var(--space-3) 20px 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
