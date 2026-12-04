<!-- RuleCheck (c165 Phase 3, call C3): a rule, a record, and how one decided the other, in three sizes (analysis §5,
     "The check, in three sizes"). The same three inputs at three densities: a rule, a record, and optionally the
     trace recorded where the rule ran (which wins over evaluating here: C11).
       line   the deciding conditions in one line: a table row, an audit drawer, a denied tool call
       card   the verdict in the host's words, the deciding conditions, the fields read; every step on request
       bench  the rule editable (text and builder), the record editable, the evaluation, cases along the bottom
     What the person reads is the `title` the host gives ("Why this was raised", "Try it"), not this name. -->
<template>
  <!-- line -->
  <span v-if="size === 'line'" class="inline-flex min-w-0 items-baseline gap-2" data-rule-check="line">
    <RuleWhy :rule="rule" :record="record" :trace="trace" :result="result" :context="context" :words="words" :max="2" :omit-kind="omitKind" inline />
  </span>

  <!-- card -->
  <section v-else-if="size === 'card'" class="min-w-0 rounded-12 border border-stroke bg-surface p-5" data-rule-check="card">
    <div v-if="title" class="mb-2 text-12 font-bold uppercase tracking-wider text-content-subtle">{{ title }}</div>
    <RuleVerdict :result="check.result.value" :context="context" :words="words" size="md" :waiting="record || trace || result ? 'Checking…' : 'No record to check against.'" />
    <div v-if="recorded" class="mt-1 text-12 text-content-subtle" data-check-recorded>{{ recorded }}</div>
    <div class="mt-4">
      <div class="mb-1.5 text-12 font-semi text-content-subtle">What decided it</div>
      <RuleWhy :rule="rule" :result="check.result.value" :context="context" :words="words" :max="3" />
    </div>
    <div class="mt-4">
      <RuleRecord :rule="rule" :record="record" :result="check.result.value" :context="context" :words="words" :tabs="true">
        <template v-if="$slots.record" #record="s"><slot name="record" v-bind="s" /></template>
      </RuleRecord>
    </div>
    <div class="mt-4 border-t border-stroke pt-3">
      <button type="button" class="text-12 text-primary hover:underline" data-check-every @click="every = !every">{{ every ? 'Hide the steps' : 'Show every step' }}</button>
      <div v-if="every" class="mt-2 flex flex-col gap-3">
        <RuleText :rule="rule" :trace="check.result.value?.trace" :context="context" parse block />
        <RuleTrace :rule="rule" :result="check.result.value" :context="context" :words="words" open="all" />
      </div>
    </div>
  </section>

  <!-- bench -->
  <div v-else class="grid min-w-0 gap-4 lg:grid-cols-2" data-rule-check="bench">
    <section class="min-w-0 rounded-12 border border-stroke bg-surface p-5">
      <div class="mb-2 flex items-center justify-between gap-3">
        <div class="text-14 font-bold text-content">{{ title ?? 'Rule' }}</div>
        <div class="flex items-center gap-3"><slot name="rule-actions" /></div>
      </div>
      <RuleEditor :model-value="rule" :context="context" :record="record" :min-rows="5" @update:model-value="(v: string) => $emit('update:rule', v)" />
      <div class="mt-4">
        <RuleBuilder :model-value="rule" :context="context" :record="evaluated ? record : undefined" @update:model-value="(v: string) => $emit('update:rule', v)" />
      </div>
      <label class="mt-3 flex items-center gap-2 text-12 text-content-muted"><input v-model="evaluated" type="checkbox" class="rounded-4"> Each condition's result, in the builder</label>
    </section>

    <section class="row-span-2 min-w-0 rounded-12 border border-stroke bg-surface p-5">
      <RuleVerdict :result="check.result.value" :context="context" :words="words" size="lg" waiting="Choose a record to check the rule against." />
      <div v-if="recorded" class="mt-1 text-12 text-content-subtle">{{ recorded }}</div>
      <div class="mt-4">
        <div class="mb-1.5 text-12 font-semi text-content-subtle">What decided it</div>
        <RuleWhy :rule="rule" :result="check.result.value" :context="context" :words="words" :max="4" />
      </div>
      <div class="mt-5 border-t border-stroke pt-3">
        <div class="mb-2 flex items-center justify-between">
          <span class="text-12 font-semi text-content-subtle">Every step</span>
          <UxTabGroup v-model="open" :options="[{ value: 'deciding', label: 'What decided it' }, { value: 'all', label: 'All' }]" />
        </div>
        <RuleTrace :rule="rule" :result="check.result.value" :context="context" :words="words" :open="open" />
      </div>
    </section>

    <section class="min-w-0 rounded-12 border border-stroke bg-surface p-5">
      <div class="mb-2 text-14 font-bold text-content">{{ recordTitle }}</div>
      <RuleRecord :rule="rule" :record="record" :result="check.result.value" :context="context" :words="words" editable @update:record="(r: Record<string, unknown>) => $emit('update:record', r)">
        <template v-if="$slots.record" #record="s"><slot name="record" v-bind="s" /></template>
      </RuleRecord>
    </section>

    <section v-if="cases?.length" class="min-w-0 rounded-12 border border-stroke bg-surface p-5 lg:col-span-2">
      <div class="mb-2 text-14 font-bold text-content">Cases</div>
      <RuleCases :rule="rule" :cases="cases" :model-value="caseId" :context="context" :words="words" :custom="!!record && !cases.some((c) => c.id === caseId)" @select="(c: CaseLike) => $emit('case', c)" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EvalResponse, Status, TraceNode } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import type { CaseLike } from '$layer/utils/rulekit/case'
import { useCheck } from '$layer/utils/rulekit/useCheck'

const props = withDefaults(defineProps<{
  size?: 'line' | 'card' | 'bench'
  rule: string
  record?: Record<string, unknown>
  /** the trace recorded where the rule ran, instead of evaluating here */
  trace?: TraceNode
  /** or a whole evaluation */
  result?: EvalResponse
  context?: RuleContext
  /** status words, when there is no context */
  words?: Partial<Record<Status, string>>
  /** the host's title: "Why this was raised", "Try it" */
  title?: string
  /** what happened where the rule ran, in a line ("Sentinel flagged this at 14:02") */
  recorded?: string
  /** bench: the cases along the bottom, and the chosen one's id */
  cases?: CaseLike[]
  caseId?: string
  /** line: leave out the kind's own condition when others decided it too (a list whose rows say their kind) */
  omitKind?: boolean
}>(), { size: 'card', omitKind: false })
defineEmits<{ 'update:rule': [rule: string]; 'update:record': [record: Record<string, unknown>]; case: [c: CaseLike] }>()

const check = useCheck({ rule: () => props.rule, record: () => props.record, trace: () => props.trace, result: () => props.result })
const every = ref(false)
const evaluated = ref(true)
const open = ref<'deciding' | 'all'>('deciding')
const recordTitle = computed(() => {
  const w = props.context?.words.record
  return w ? `The ${w}` : 'Record'
})
</script>
