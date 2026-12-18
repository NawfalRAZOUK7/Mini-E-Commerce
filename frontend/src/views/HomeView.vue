<script setup lang="ts">
/** Home page: hero, associations, showcase of products, how it works, creator, call to action. */
import { onMounted, ref } from 'vue'

import { fetchProducts } from '@/api/products'
import type { Product } from '@/api/types'
import AssoMarquee from '@/components/home/AssoMarquee.vue'
import BigWords from '@/components/home/BigWords.vue'
import CreatorSection from '@/components/home/CreatorSection.vue'
import HomeHero from '@/components/home/HomeHero.vue'
import HowItWorks from '@/components/home/HowItWorks.vue'
import JoinCta from '@/components/home/JoinCta.vue'
import ShowcaseWall from '@/components/home/ShowcaseWall.vue'

/** Associations of the campus, until they come from the API (#74). */
const ASSOCIATIONS = [
  { initials: 'BDE', name: 'BDE Sciences' },
  { initials: 'BDS', name: 'BDS Anglet' },
  { initials: 'CC', name: 'Ciné Club' },
  { initials: 'MU', name: 'Asso Musique' },
  { initials: 'GA', name: 'Gala UPPA' },
  { initials: 'HU', name: 'Humanitaire' },
]

const products = ref<Product[]>([])

onMounted(async () => {
  try {
    products.value = await fetchProducts()
  } catch {
    // The showcase stays empty; the rest of the page does not depend on the API
  }
})
</script>

<template>
  <div class="home">
    <HomeHero />
    <AssoMarquee :associations="ASSOCIATIONS" />
    <BigWords />
    <ShowcaseWall :products="products" />
    <HowItWorks />
    <CreatorSection />
    <JoinCta />
  </div>
</template>

<style scoped>
.home {
  overflow-x: clip;
}
</style>
