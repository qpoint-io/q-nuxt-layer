<!-- RuleWhy (c165 Phase 3): the conditions that decided a result, as one or two lines (analysis §3, Clarify: "which
     conditions decided this"). An or that matched, by its first matching branch; an and that didn't, by its first
     failing condition; a rule that couldn't tell, by the conditions that couldn't (deciding.ts). Each line is the
     condition with its mark and what the record held for it, and a type mismatch said as itself. `inline` runs them
     in one line, for a table row or a denied call (Rule Check's Line). Fed a rule and a record, or a recorded trace. -->
<template>
  <component :is="inline ? 'span' : 'ul'" class="min-w-0" :class="inline ? 'inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5' : 'm-0 flex list-none flex-col gap-1.5 p-0'" :data-rule-why="steps.length">
    <template v-if="steps.length">
      <component :is="inline ? 'span' : 'li'" v-for="(s, i) in steps" :key="s.id" class="min-w-0" :class="inline ? 'inline-flex items-baseline gap-1.5' : 'flex items-start gap-2'" :data-why="s.id" :data-status="s.status">
        <span v-if="inline && i > 0" class="text-12 text-content-subtle">·</span>
        <RuleStatus :status="s.status" :context="context" :words="words" mark-only size="sm" :class="inline ? '' : 'mt-1'" />
        <span class="min-w-0">
          <span v-if="s.inverted" class="mr-1 text-12 font-semi text-content-subtle" title="This condition sits under a not: its result counts the other way">not</span>
          <RuleText :rule="s.text" class="text-12" />
          <template v-for="r in s.reads.filter((x) => !(inline && saysItself(s.text, x)))" :key="r.path">
            <span class="ml-1.5 text-12" :class="r.missing ? 'text-orange-600 dark:text-orange-300' : 'text-content-muted'" data-why-read>
              <template v-if="r.missing">no <code class="font-mono">{{ r.path }}</code> in this {{ record }}</template>
              <template v-else><code class="font-mono">{{ r.path }}</code> is <span class="font-mono font-semi text-content">{{ shownValue(r.value) }}</span></template>
            </span>
          </template>
          <span v-if="s.mismatch" class="ml-1.5 text-12 text-rose-600 dark:text-rose-400" :title="s.mismatch.title" data-why-mismatch>{{ s.mismatch.text }}</span>
        </span>
      </component>
      <component :is="inline ? 'span' : 'li'" v-if="more" class="text-12 text-content-subtle">and {{ more }} more</component>
    </template>
    <component :is="inline ? 'span' : 'li'" v-else class="text-12 text-content-subtle">{{ empty }}</component>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { EvalResponse, Status, TraceNode } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { shownValue as sv } from '$layer/utils/rulekit/deciding'
import { useCheck } from '$layer/utils/rulekit/useCheck'

const props = withDefaults(defineProps<{
  rule: string
  record?: unknown
  /** the trace recorded where the rule ran, instead of evaluating here */
  trace?: TraceNode
  result?: EvalResponse
  context?: RuleContext
  words?: Partial<Record<Status, string>>
  /** how many conditions to show before "and N more" */
  max?: number
  inline?: boolean
  /** leave out a condition on the kind of record alone (the context's kindField) when others decided it too: for a
   *  list whose rows already say their kind ("read production.yaml") */
  omitKind?: boolean
}>(), { max: 2, inline: false, omitKind: false })

const check = useCheck({ rule: () => props.rule, record: () => props.record, trace: () => props.trace, result: () => props.result })
const kindOnly = (s: { reads: { path: string }[] }) => !!props.context?.kindField && s.reads.length > 0 && s.reads.every((r) => r.path === props.context!.kindField)
const shownWhy = computed(() => {
  const all = check.why.value
  if (!props.omitKind) return all
  const rest = all.filter((s) => !kindOnly(s))
  return rest.length ? rest : all
})
const steps = computed(() => shownWhy.value.slice(0, props.max))
const more = computed(() => Math.max(0, shownWhy.value.length - props.max))
const record = computed(() => props.context?.words.record ?? 'record')
const empty = computed(() => (check.root.value && check.result.value ? 'No single condition decided this.' : 'Not checked yet.'))
// bound locally: a template-only import can be dropped by a consumer's transform
const shownValue = sv
/** in a line, a value the condition already says (`event.type == "file.read"`, and it was) isn't said twice */
const saysItself = (text: string, r: { missing: boolean; value?: unknown }) => !r.missing && text.includes(sv(r.value))
</script>
