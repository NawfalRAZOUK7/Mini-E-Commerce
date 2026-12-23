<script setup lang="ts">
/** Home page: hero, associations, showcase of products, how it works, creator, call to action. */
import { onMounted, ref } from 'vue'

import { fetchAssociations } from '@/api/associations'
import { fetchProducts } from '@/api/products'
import type { AssociationSummary, Product } from '@/api/types'
import AssoMarquee from '@/components/home/AssoMarquee.vue'
import BigWords from '@/components/home/BigWords.vue'
import CreatorSection from '@/components/home/CreatorSection.vue'
import HomeHero from '@/components/home/HomeHero.vue'
import HowItWorks from '@/components/home/HowItWorks.vue'
import JoinCta from '@/components/home/JoinCta.vue'
import ShowcaseWall from '@/components/home/ShowcaseWall.vue'

/** Shown until the API answers (or if it does not): the band is never empty. */
const FALLBACK: AssociationSummary[] = [
  { id: 0, slug: '', initials: 'BDE', name: 'BDE Sciences' },
  { id: 0, slug: '', initials: 'BDS', name: 'BDS Anglet' },
  { id: 0, slug: '', initials: 'CC', name: 'Ciné Club' },
  { id: 0, slug: '', initials: 'MU', name: 'Asso Musique' },
  { id: 0, slug: '', initials: 'GA', name: 'Gala UPPA' },
  { id: 0, slug: '', initials: 'HU', name: 'Humanitaire' },
]

const products = ref<Product[]>([])
/** #121: the real associations, each band item links to its page. */
const associations = ref<AssociationSummary[]>(FALLBACK)

onMounted(async () => {
  const [productsResult, associationsResult] = await Promise.allSettled([
    fetchProducts(),
    fetchAssociations(),
  ])
  // On failure the showcase stays empty and the band keeps its fallback:
  // the rest of the page does not depend on the API
  if (productsResult.status === 'fulfilled') products.value = productsResult.value
  if (associationsResult.status === 'fulfilled' && associationsResult.value.length > 0) {
    associations.value = associationsResult.value
  }
})
</script>

<template>
  <div class="home">
    <HomeHero />
    <AssoMarquee :associations="associations" />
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
