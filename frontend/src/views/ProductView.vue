<script setup lang="ts">
defineProps<{ id: number }>()
</script>

<template>
  <section>
    <h1>Produit n° {{ id }}</h1>
    <p>Bientôt disponible : le détail d’un produit (#14).</p>
  </section>
</template>
