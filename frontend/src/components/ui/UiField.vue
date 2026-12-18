<script setup lang="ts">
/**
 * Label, hint and error around a form control. The control is passed in the default slot,
 * which receives the ids to link it: `<input :id="id" :aria-describedby="describedBy">`.
 */
import { computed, useId } from 'vue'

const props = defineProps<{
  label: string
  hint?: string
  error?: string | null
  required?: boolean
}>()

const id = useId()
const hintId = `${id}-hint`
const errorId = `${id}-error`

// The hint is hidden while an error is shown, so only the visible text describes the control
const describedBy = computed(() => (props.error ? errorId : props.hint ? hintId : undefined))
</script>

<template>
  <div class="ui-field" :class="{ 'ui-field--invalid': error }">
    <label :for="id" class="ui-field__label">
      {{ label }}
      <span v-if="required" class="ui-field__required" aria-hidden="true">*</span>
    </label>
    <slot :id="id" :described-by="describedBy" :invalid="Boolean(error)" />
    <p v-if="hint && !error" :id="hintId" class="ui-field__hint">{{ hint }}</p>
    <p v-if="error" :id="errorId" class="ui-field__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.ui-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.ui-field__label {
  font-weight: 600;
  font-size: var(--text-sm);
}

.ui-field__required {
  color: var(--color-danger);
  margin-left: 0.15rem;
}

.ui-field__hint,
.ui-field__error {
  margin: 0;
  font-size: 0.8rem;
}

.ui-field__hint {
  color: var(--color-muted);
}

.ui-field__error {
  color: var(--color-danger);
  font-weight: 600;
}
</style>
