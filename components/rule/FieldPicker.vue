<!-- RuleFieldPicker (c165 Phase 1): chooses a field from the host's catalog, grouped by its root, each with
     its type and description; a typed path is always allowed (analysis §2: "A typed path is always allowed").
     With a kind (event.type exec), only the fields that kind carries are offered. Built on UxCombobox. -->
<template>
  <UxCombobox
    :model-value="modelValue"
    :options="options"
    :placeholder="placeholder"
    :invalid="invalid"
    :disabled="disabled"
    inline
    mono
    size="sm"
    :max-items="200"
    @update:model-value="(v: string) => emit('update:modelValue', v)"
  >
    <template #option="{ option }">
      <div class="flex min-w-0 items-baseline gap-2">
        <span class="font-mono text-12 text-content">{{ option.label ?? option.value }}</span>
        <span class="shrink-0 text-11 text-content-subtle">{{ option.detail }}</span>
      </div>
      <div v-if="descriptions[option.value]" class="truncate text-11 text-content-muted">{{ descriptions[option.value] }}</div>
    </template>
  </UxCombobox>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { fieldsFor } from '$layer/utils/rulekit/context'

const props = withDefaults(defineProps<{
  modelValue: string
  context?: RuleContext
  /** the kind the rule is about (its guard's value): only that kind's fields are offered */
  kind?: string
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
}>(), { placeholder: 'field' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const fields = computed(() => (props.context ? fieldsFor(props.context, props.kind) : []))
// one entry per path: a field several kinds share (control's `kind`) is offered once
const options = computed(() => {
  const seen = new Set<string>()
  return fields.value.filter((f) => !seen.has(f.path) && seen.add(f.path)).map((f) => ({
    value: f.path,
    detail: `${f.type}${f.of ? ` of ${f.of}` : ''}${f.optional ? '?' : ''}`,
    group: f.path.includes('.') ? f.path.split('.')[0] : 'fields',
  }))
})
const descriptions = computed<Record<string, string>>(() => Object.fromEntries(fields.value.map((f) => [f.path, f.description])))
</script>
