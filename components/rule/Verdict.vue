<!-- RuleVerdict (c165 Phase 3): a result in the host's words (analysis §5, plan §3 rule 5). The status as a mark and a
     word, then the context's sentence for it; when the rule couldn't tell, the sentence names the fields the record
     lacked ("This operation couldn't be checked: it has no dst.ip"); an error says what the engine said. Given
     `result` (an evaluation, the browser's or one recorded where the rule ran), or `status` with `missing`. -->
<template>
  <div class="min-w-0" :data-rule-verdict="shown ?? 'none'">
    <template v-if="shown">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <RuleStatus :status="shown" :context="context" :words="words" :size="size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'" :class="size === 'md' ? 'text-16 font-bold' : ''" />
        <span v-if="returned" class="font-mono text-12 text-content-muted">returned <span class="text-content">{{ returned }}</span></span>
      </div>
      <p v-if="line" class="mt-1 text-13 text-content-muted" :class="size === 'sm' ? 'text-12' : ''" data-verdict-line>{{ line }}</p>
      <p v-if="errorText" class="mt-1 break-words font-mono text-12 text-rose-600 dark:text-rose-400" data-verdict-error>{{ errorText }}</p>
    </template>
    <p v-else class="text-13 text-content-subtle">{{ waiting }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { EvalResponse, Status } from '$layer/utils/rulekit/engine'
import { say, type RuleContext } from '$layer/utils/rulekit/context'

const props = withDefaults(defineProps<{
  /** an evaluation: its status, missing fields, error and value */
  result?: EvalResponse
  /** or a status alone (with `missing`) */
  status?: Status
  missing?: string[]
  context?: RuleContext
  /** the status words, when there is no context (a playground says Pass and Fail) */
  words?: Partial<Record<Status, string>>
  size?: 'sm' | 'md' | 'lg'
  /** said while there is no result yet */
  waiting?: string
}>(), { size: 'md', waiting: 'No result yet.' })

const shown = computed<Status | undefined>(() => props.status ?? (props.result ? (props.result.ok ? props.result.status : 'error') : undefined))
const fields = computed(() => props.missing ?? props.result?.missingFields ?? [])
/** the context's sentence: for an error its slot holds the engine's reason, for can't-tell the fields it lacked */
const line = computed(() => {
  const s = shown.value
  if (!s) return ''
  const named = fields.value.join(' or ')
  let text = ''
  if (props.context) text = say(props.context, s, s === 'error' ? props.result?.error || 'the engine said no' : named || undefined)
  else if ((s === 'missing' || s === 'unknown') && named) text = `Can't tell: the record has no ${named}.`
  // a host whose sentence is only its word (a playground's "Pass.") says it once
  const word = props.words?.[s] ?? props.context?.words.status[s]
  return word && text.replace(/\.$/, '').trim().toLowerCase() === word.toLowerCase() ? '' : text
})
/** the engine's reason, when no sentence carried it */
const errorText = computed(() => (shown.value === 'error' && !props.context ? props.result?.error : undefined))
/** a rule whose last step isn't true or false returns a value: said, as the playground does */
const returned = computed(() => {
  const v = props.result?.value
  return v === undefined || typeof v === 'boolean' ? '' : JSON.stringify(v)
})
</script>
