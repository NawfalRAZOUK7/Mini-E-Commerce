<script setup lang="ts">
/** Text input with its label, hint and error (built on UiField). Use with v-model. */
import UiField from './UiField.vue'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | number>()

defineProps<{
  label: string
  hint?: string
  error?: string | null
  required?: boolean
}>()
</script>

<template>
  <UiField
    v-slot="{ id, describedBy, invalid }"
    :label="label"
    :hint="hint"
    :error="error"
    :required="required"
  >
    <input
      :id="id"
      v-model="model"
      v-bind="$attrs"
      class="ui-control"
      :required="required"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
    />
  </UiField>
</template>
