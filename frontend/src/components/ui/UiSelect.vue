<script setup lang="ts">
/** Select with its label, hint and error (built on UiField). Use with v-model. */
import UiField from './UiField.vue'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | number>()

defineProps<{
  label: string
  options: ReadonlyArray<{ value: string | number; label: string }>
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
    <select
      :id="id"
      v-model="model"
      v-bind="$attrs"
      class="ui-control ui-control--select"
      :required="required"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
  </UiField>
</template>
