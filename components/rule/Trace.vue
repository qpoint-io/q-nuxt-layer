<!-- RuleTrace (c165 Phase 3): a result as the tree of its steps, each with its status (analysis §5). The deciding
     path is open and the rest folds to one line each ("2 conditions, didn't decide"), so a rule of any size reads
     as the few steps that mattered (analysis §3, Clarify); `open="all"` opens every step. A condition shows what the
     record held, a type mismatch on its own line, and a step the engine never reached says "not checked". This is
     the playground's Blocks view, read-only, with the path; the editable tree is RuleBuilder with a record (C5). -->
<template>
  <div class="min-w-0 text-13" :data-rule-trace="check.status.value ?? 'none'">
    <RuleTraceStep v-if="check.root.value && check.result.value" :step="check.root.value" :context="context" :words="words" :open="open" :depth="0" :selected="selected" @select="(id: string) => $emit('select', id)" />
    <p v-else-if="check.root.value" class="text-12 text-content-subtle">Give it a record to see each step.</p>
    <p v-else class="text-12 text-content-subtle">Reading the rule…</p>
  </div>
</template>

<script setup lang="ts">
import type { EvalResponse, Status, TraceNode } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { useCheck } from '$layer/utils/rulekit/useCheck'

const props = withDefaults(defineProps<{
  rule: string
  record?: unknown
  trace?: TraceNode
  result?: EvalResponse
  context?: RuleContext
  words?: Partial<Record<Status, string>>
  /** 'deciding': the path that decided it open, the rest folded; 'all': every step open */
  open?: 'deciding' | 'all'
  /** a step's id, marked */
  selected?: string
}>(), { open: 'deciding' })
defineEmits<{ select: [id: string] }>()

const check = useCheck({ rule: () => props.rule, record: () => props.record, trace: () => props.trace, result: () => props.result })
</script>
