<!-- RuleCases (c165 Phase 3): named records with the outcome each should have, checked against the rule as it is
     now (analysis §3, Enhance: "Cases become tests"). Each chip carries its expected mark; a chip whose outcome has
     changed is marked and says from what to what. v-model is the chosen case's id; a record that is none of them
     shows as "Custom record". One line counts how many come out as expected. -->
<template>
  <div class="min-w-0" :data-rule-cases="summary.changed ? 'changed' : 'as-expected'">
    <div role="radiogroup" :aria-label="label" class="flex flex-wrap gap-1.5">
      <button
        v-for="c in cases" :key="c.id" type="button" role="radio" :aria-checked="c.id === modelValue"
        class="flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-12 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        :class="c.id === modelValue ? 'border-stroke-strong bg-surface-sunken text-content' : 'border-stroke text-content-muted hover:bg-surface-sunken hover:text-content'"
        :title="titleOf(c)" :data-case="c.id" :data-actual="actual[c.id] ?? 'pending'"
        @click="choose(c)"
      >
        <RuleStatus :status="c.expect" :context="context" :words="words" mark-only size="sm" />
        {{ c.label }}
        <RuleStatus v-if="changed(c)" status="error" mark-only size="sm" :words="{ error: 'Changed' }" data-case-changed />
      </button>
      <span v-if="custom" class="flex h-7 items-center rounded-full border border-dashed border-stroke-strong px-2.5 text-12 text-content">Custom record</span>
    </div>
    <p v-if="showSummary && cases.length" class="mt-1.5 text-12" :class="summary.changed ? 'text-rose-600 dark:text-rose-400' : 'text-content-subtle'" data-cases-summary>
      {{ summary.agree }} of {{ cases.length }} as expected<template v-if="summary.changed">; {{ summary.changed }} changed</template><template v-if="summary.pending"> ({{ summary.pending }} not checked yet)</template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Status } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import type { CaseLike } from '$layer/utils/rulekit/case'
import { useRuleEngine } from '$layer/utils/rulekit/inject'

const props = withDefaults(defineProps<{
  rule: string
  cases: CaseLike[]
  /** the chosen case's id */
  modelValue?: string
  context?: RuleContext
  words?: Partial<Record<Status, string>>
  /** show "Custom record" (the record in play is none of the cases) */
  custom?: boolean
  showSummary?: boolean
  label?: string
}>(), { custom: false, showSummary: true, label: 'Cases' })
const emit = defineEmits<{ 'update:modelValue': [id: string]; select: [c: CaseLike] }>()

const engine = useRuleEngine()
const actual = ref<Record<string, Status | undefined>>({})
let seq = 0
watch([() => props.rule, () => props.cases], async ([rule, cases]) => {
  if (!engine) return
  const mine = ++seq
  const pairs = await Promise.all(cases.map(async (c) => {
    const r = await engine.evaluate(rule, c.input)
    return [c.id, r.ok ? r.status : 'error'] as const
  }))
  if (mine === seq) actual.value = Object.fromEntries(pairs)
}, { immediate: true })

const word = (s: Status) => props.words?.[s] ?? props.context?.words.status[s] ?? s
const changed = (c: CaseLike) => actual.value[c.id] !== undefined && actual.value[c.id] !== c.expect
const titleOf = (c: CaseLike) => {
  const now = actual.value[c.id]
  return `${c.description ? `${c.description}. ` : ''}Expected: ${word(c.expect)}${now && now !== c.expect ? `; now: ${word(now)}` : ''}.`
}
const summary = computed(() => {
  let agree = 0, changedN = 0, pending = 0
  for (const c of props.cases) {
    const a = actual.value[c.id]
    if (a === undefined) pending++
    else if (a === c.expect) agree++
    else changedN++
  }
  return { agree, changed: changedN, pending }
})
function choose(c: CaseLike) {
  emit('update:modelValue', c.id)
  emit('select', c)
}
</script>
