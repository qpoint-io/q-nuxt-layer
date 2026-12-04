<!-- RuleOperatorPicker (c165 Phase 1): the operators that fit a field's type, each in its plain meaning
     ("is one of", "matches the pattern"), narrowed by what the host's engine runs (its limits). The value is
     the operator's spelling; an operator the rule already uses stays offered even where it doesn't fit, so
     opening the picker never rewrites the rule. Built on SentenceSelect. -->
<template>
  <SentenceSelect :model-value="current" @update:model-value="(v: string | number) => emit('update:modelValue', String(v))">
    <option v-for="o in offered" :key="o.op" :value="o.op">{{ wordsFor(o) }}</option>
  </SentenceSelect>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { FieldType, RuleContext } from '$layer/utils/rulekit/context'
import { operatorFor, operatorsFor, type OperatorDef } from '$layer/utils/rulekit/operators'

const props = withDefaults(defineProps<{
  /** the spelling the rule uses (`==`, `ne`, `=~`, `not in`) */
  modelValue: string
  type?: FieldType
  context?: RuleContext
  /** 'meaning': "is one of"; 'symbol': `in`; 'both': "is one of (in)" */
  label?: 'meaning' | 'symbol' | 'both'
}>(), { label: 'meaning' })

const emit = defineEmits<{ 'update:modelValue': [op: string] }>()

const used = computed(() => operatorFor(props.modelValue))
const current = computed(() => used.value?.op ?? props.modelValue)
const offered = computed<OperatorDef[]>(() => {
  const list = operatorsFor(props.type, props.context)
  return used.value && !list.includes(used.value) ? [used.value, ...list] : list
})
const wordsFor = (o: OperatorDef) => (props.label === 'symbol' ? o.op : props.label === 'both' ? `${o.meaning} (${o.op})` : o.meaning)
</script>
