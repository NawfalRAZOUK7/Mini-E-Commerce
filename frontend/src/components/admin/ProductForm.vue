<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'

import type {
  Association,
  CategorySummary,
  ManagedProduct,
  Product,
  ProductInput,
  ProductType,
} from '@/api/types'
import { fromLocalInput, toLocalInput } from '@/utils/event'

const props = defineProps<{
  /** Product to edit; none to create a new one. */
  product?: Product | ManagedProduct | null
  /** Associations that can sell the product (choice shown in the form). */
  associations: Association[]
  /** #122: categories the product can be put in (optional choice). */
  categories?: CategorySummary[]
  submitting?: boolean
}>()

const emit = defineEmits<{
  /** image: a new photo to upload once the product is saved (#82). */
  submit: [input: ProductInput, image: File | null]
  cancel: []
}>()

/** Same limits as the API: it checks the bytes again. */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE_BYTES = 2 * 1024 * 1024

const image = ref<File | null>(null)
const imageProblem = ref<string | null>(null)
/** Local preview of the chosen photo (object URL freed when replaced). */
const preview = ref<string | null>(null)
const shownImage = computed(() => preview.value ?? props.product?.imageUrl ?? null)

function onImage(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  imageProblem.value = null
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = null
  image.value = null
  if (!file) return
  if (!IMAGE_TYPES.includes(file.type)) {
    imageProblem.value = 'La photo doit être un fichier JPEG, PNG ou WebP.'
    return
  }
  if (file.size > MAX_IMAGE_BYTES) {
    imageProblem.value = 'La photo fait au plus 2 Mo.'
    return
  }
  image.value = file
  preview.value = URL.createObjectURL(file)
}

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value)
})

/** BR16: with sizes on sale, the stock is theirs; the field only shows their sum. */
const variantStock = computed(() => {
  const active = (props.product?.variants ?? []).filter((v) => !('isActive' in v) || v.isActive)
  return active.length > 0 ? active.reduce((sum, v) => sum + v.stock, 0) : null
})

const form = reactive({
  name: props.product?.name ?? '',
  description: props.product?.description ?? '',
  price: props.product ? String(props.product.price) : '',
  stock: props.product ? String(props.product.stock) : '',
  // Kept as it is: the photo is changed by uploading a file (#82)
  imageUrl: props.product?.imageUrl ?? '',
  // A single association is chosen for the user
  associationId:
    props.product?.association.id ??
    (props.associations.length === 1 ? props.associations[0]!.id : ''),
  // #122: '' = no category
  categoryId: props.product?.category?.id ?? ('' as number | ''),
  // #123: a ticket for an event; the stock is its seats
  type: (props.product?.type ?? 'ITEM') as ProductType,
  eventStartsAt: toLocalInput(
    (props.product as ManagedProduct | undefined)?.eventStartsAt ?? props.product?.event?.startsAt,
  ),
  eventPlace:
    (props.product as ManagedProduct | undefined)?.eventPlace ?? props.product?.event?.place ?? '',
})
const isTicket = computed(() => form.type === 'TICKET')
const problem = ref<string | null>(null)

/** Same rules as CreateProductDto: checked here first for a quicker answer. */
function validate(): ProductInput | string {
  const name = form.name.trim()
  if (!name) return 'Le nom est requis.'
  if (name.length > 150) return 'Le nom fait au plus 150 caractères.'

  const price = Number(form.price.replace(',', '.'))
  if (form.price.trim() === '' || !Number.isFinite(price) || price < 0)
    return 'Le prix doit être un nombre positif.'
  if (Math.round(price * 100) !== price * 100) return 'Le prix a au plus 2 décimales.'

  const stock = Number(form.stock)
  if (form.stock.trim() === '' || !Number.isInteger(stock) || stock < 0)
    return 'Le stock doit être un entier positif.'

  if (form.associationId === '') return 'Choisis l’association qui vend le produit.'

  const eventStartsAt = isTicket.value ? fromLocalInput(form.eventStartsAt) : null
  const eventPlace = isTicket.value ? form.eventPlace.trim() : ''
  if (isTicket.value && !eventStartsAt) return 'Indique la date et l’heure de l’événement.'
  if (isTicket.value && !eventPlace) return 'Indique le lieu de l’événement.'
  if (eventPlace.length > 150) return 'Le lieu fait au plus 150 caractères.'

  return {
    name,
    description: form.description.trim() || null,
    price,
    stock,
    imageUrl: form.imageUrl.trim() || null,
    associationId: Number(form.associationId),
    categoryId: form.categoryId === '' ? null : Number(form.categoryId),
    type: form.type,
    eventStartsAt,
    eventPlace: eventPlace || null,
  }
}

function submit(): void {
  const result = validate()
  if (typeof result === 'string') {
    problem.value = result
    return
  }
  if (imageProblem.value) {
    problem.value = imageProblem.value
    return
  }
  problem.value = null
  emit('submit', result, image.value)
}
</script>

<template>
  <form class="form product-form" novalidate @submit.prevent="submit">
    <h2>{{ product ? `Modifier « ${product.name} »` : 'Nouveau produit' }}</h2>

    <p v-if="problem" role="alert" class="form__error">{{ problem }}</p>

    <label class="field">
      Nom
      <input v-model="form.name" name="name" maxlength="150" required />
    </label>

    <label class="field">
      Association
      <select v-model="form.associationId" name="associationId" required>
        <option value="" disabled>Choisir une association</option>
        <option v-for="association in associations" :key="association.id" :value="association.id">
          {{ association.name }}
        </option>
      </select>
    </label>

    <fieldset class="field kind">
      <legend>Type</legend>
      <label><input v-model="form.type" type="radio" name="type" value="ITEM" /> Article</label>
      <label>
        <input
          v-model="form.type"
          type="radio"
          name="type"
          value="TICKET"
          :disabled="variantStock !== null"
        />
        Billet d’événement
      </label>
      <span v-if="variantStock !== null" class="field__hint">
        Un produit avec des tailles ne peut pas devenir un billet.
      </span>
    </fieldset>

    <div v-if="isTicket" class="form__row">
      <label class="field">
        Date et heure
        <input v-model="form.eventStartsAt" name="eventStartsAt" type="datetime-local" required />
      </label>
      <label class="field">
        Lieu
        <input v-model="form.eventPlace" name="eventPlace" maxlength="150" required />
      </label>
    </div>

    <label class="field">
      Catégorie
      <select v-model="form.categoryId" name="categoryId">
        <option value="">Sans catégorie</option>
        <option v-for="category in categories ?? []" :key="category.id" :value="category.id">
          {{ category.name }}
        </option>
      </select>
    </label>

    <label class="field">
      Description
      <textarea v-model="form.description" name="description" rows="3" maxlength="2000" />
    </label>

    <div class="form__row">
      <label class="field">
        Prix (€)
        <input v-model="form.price" name="price" inputmode="decimal" required />
      </label>
      <label class="field">
        {{ isTicket ? 'Places' : 'Stock' }}
        <input
          v-if="variantStock === null"
          v-model="form.stock"
          name="stock"
          inputmode="numeric"
          required
        />
        <template v-else>
          <input :value="variantStock" name="stock" disabled aria-describedby="stock-hint" />
          <span id="stock-hint" class="field__hint">Somme des tailles en vente</span>
        </template>
      </label>
    </div>

    <div class="photo">
      <img v-if="shownImage" :src="shownImage" alt="" class="photo__preview" />
      <label class="field photo__field">
        Photo (JPEG, PNG ou WebP, 2 Mo max, facultatif)
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          @change="onImage"
        />
      </label>
    </div>
    <p v-if="imageProblem" class="form__error">{{ imageProblem }}</p>

    <div class="product-form__actions">
      <button type="submit" class="button" :disabled="submitting">
        {{ product ? 'Enregistrer' : 'Ajouter le produit' }}
      </button>
      <button type="button" class="button button--ghost" @click="emit('cancel')">Annuler</button>
    </div>
  </form>
</template>

<style scoped>
.product-form {
  max-width: none;
}

.product-form h2 {
  font-size: 1.15rem;
  margin: 0;
}

.kind {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  border: 0;
}

.kind legend {
  width: 100%;
  margin-bottom: var(--space-1);
}

.kind label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-weight: 400;
}

.photo {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.photo__preview {
  width: 72px;
  height: 72px;
  border-radius: var(--radius);
  object-fit: cover;
  border: 1px solid var(--color-border);
}

.photo__field {
  flex: 1;
}

.product-form__actions {
  display: flex;
  gap: var(--space-2);
}
</style>
