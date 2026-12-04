<!-- RuleCondition (c165 Phase 1): one row of a rule, field · operator · value (analysis §5). Inside
     RuleBuilder it edits its own condition's text, which the builder checks with the engine before it
     becomes the rule. With a record: its status, the record's actual value for the field ("can't tell"
     when the record lacks it), and a type mismatch on its own line, never a quiet fail (analysis §3,
     Clarify). Before any record: the lint's word on it (a field this kind never carries, a wrong type).
     A condition the row can't split (a call, a default, an object) is shown and edited as its own text. -->
<template>
  <div class="min-w-0" :data-condition="item.id" :data-status="status ?? 'none'">
    <div class="flex flex-wrap items-center gap-1.5" :class="pruned ? 'opacity-55' : ''">
      <RuleStatus v-if="status" :status="status" :context="shared.context.value" mark-only size="md" class="mr-0.5" />
      <template v-if="parts">
        <RuleFieldPicker
          :model-value="parts.field"
          :context="shared.context.value"
          :kind="shared.kind.value"
          :invalid="pathIssue?.level === 'error'"
          :disabled="shared.readonly.value"
          @update:model-value="(f: string) => setText(partsText({ ...parts!, field: f }))"
        />
        <RuleOperatorPicker
          :model-value="parts.op"
          :type="field?.type"
          :context="shared.context.value"
          @update:model-value="setOperator"
        />
        <RuleValueInput
          :model-value="parts.value"
          :type="field?.type"
          :op="parts.op"
          :node="node?.children?.[1]"
          :field="field"
          :context="shared.context.value"
          :kind="shared.kind.value"
          @update:model-value="(v: string) => setText(partsText({ ...parts!, value: v }))"
        />
      </template>
      <template v-else>
        <input
          v-if="editingText"
          v-model="draftText"
          type="text"
          class="min-w-0 flex-1 rounded-8 border border-stroke bg-surface px-2 py-0.5 font-mono text-12 text-content focus:outline-none focus:ring-2 focus:ring-primary/30"
          :aria-label="`Edit ${item.text}`"
          @keydown.enter.prevent="commitText"
          @keydown.esc.prevent="editingText = false"
          @blur="commitText"
        >
        <button v-else type="button" class="min-w-0 rounded-8 border border-stroke bg-surface px-2 py-0.5 text-left text-12 hover:border-stroke-strong" :title="'Edit as text'" :disabled="shared.readonly.value" @click="startText">
          <RuleText :rule="item.text" />
        </button>
      </template>
      <slot name="actions" />
    </div>

    <!-- the filter's empty default (C7), said once -->
    <div v-if="parts?.orEmpty" class="mt-0.5 pl-1 text-11 text-content-subtle" data-or-empty>A {{ shared.context.value?.words.record ?? 'record' }} with no <code class="font-mono">{{ parts.field }}</code> counts as empty here, so "is not" lets it through.</div>
    <!-- what the record says -->
    <div v-if="actual" class="mt-0.5 pl-1 text-12" :class="actual.missing ? 'text-orange-600 dark:text-orange-300' : 'text-content-muted'" data-actual>
      <template v-if="actual.missing">Can't tell: this {{ shared.context.value?.words.record ?? 'record' }} has no <code class="font-mono">{{ actual.path }}</code></template>
      <template v-else><code class="font-mono">{{ actual.path }}</code> is <span class="font-mono font-semi text-content">{{ actual.value }}</span> here</template>
    </div>
    <div v-if="mismatch" class="mt-0.5 pl-1 text-12 text-rose-600 dark:text-rose-400" :title="mismatch.title" data-mismatch>{{ mismatch.text }}</div>
    <div v-for="i in issues" :key="i.code + i.id" class="mt-0.5 pl-1 text-12" :class="i.level === 'error' ? 'text-rose-600 dark:text-rose-400' : i.level === 'warning' ? 'text-orange-600 dark:text-orange-300' : 'text-content-subtle'" :data-issue="i.code">{{ i.message }}</div>
    <div v-if="shared.refused.value?.id === item.id" class="mt-0.5 pl-1 text-12 text-rose-600 dark:text-rose-400">{{ shared.refused.value.message }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import type { Status } from '$layer/utils/rulekit/engine'
import { spanKey } from '$layer/utils/rulekit/ast'
import { BUILDER } from '$layer/utils/rulekit/builder'
import { resolveField } from '$layer/utils/rulekit/lint'
import { partsOf, partsText, withOperator } from '$layer/utils/rulekit/operators'
import { mismatchOf } from '$layer/utils/rulekit/deciding'
import { update, type RuleModel } from '$layer/utils/rulekit/rule-model'

const props = defineProps<{ item: Extract<RuleModel, { kind: 'cond' }> }>()
const shared = inject(BUILDER)!

const node = computed(() => shared.rule.byId.value.get(props.item.id))
const parts = computed(() => partsOf(node.value))
const field = computed(() => (parts.value && shared.context.value ? resolveField(shared.context.value, parts.value.field)?.field : undefined))

// ── the record ──
const trace = computed(() => (node.value ? shared.rule.traceBySpan.value.get(spanKey(node.value.span)) : undefined))
/** a row the engine didn't reach (inside a pruned branch) has no step of its own: it takes its nearest ancestor's pruned */
const ancestorPruned = computed(() => {
  let id = props.item.id
  while (id.includes('.')) {
    id = id.slice(0, id.lastIndexOf('.'))
    const n = shared.rule.byId.value.get(id)
    const t = n ? shared.rule.traceBySpan.value.get(spanKey(n.span)) : undefined
    if (t) return t.pruned || t.status === 'pruned'
  }
  return false
})
const status = computed<Status | undefined>(() => {
  if (!shared.evaluated.value) return undefined
  if (trace.value) return trace.value.pruned ? 'pruned' : trace.value.status
  return ancestorPruned.value ? 'pruned' : undefined
})
const pruned = computed(() => status.value === 'pruned')
const actual = computed(() => {
  const lhs = node.value?.children?.[0]
  if (!shared.evaluated.value || !lhs || lhs.kind !== 'path' || pruned.value) return undefined
  const t = shared.rule.traceBySpan.value.get(spanKey(lhs.span))
  if (!t) return undefined
  const path = lhs.path || lhs.text
  if (t.missingFields?.length || t.status === 'missing') return { path, missing: true as const }
  return { path, missing: false as const, value: JSON.stringify(t.value) }
})
// a type mismatch, in the person's terms (deciding.ts mismatchOf: the engine's own words are the tooltip)
const mismatch = computed(() => {
  const lhs = node.value?.children?.[0]
  if (!shared.evaluated.value || !lhs) return undefined
  return mismatchOf(node.value, trace.value, shared.rule.traceBySpan.value.get(spanKey(lhs.span)))
})
// ── the lint ──
const issues = computed(() => {
  const n = node.value
  if (!n) return []
  return [n, ...(n.children ?? [])].flatMap((c) => shared.rule.issuesByNode.value.get(c.id) ?? [])
})
const pathIssue = computed(() => issues.value.find((i) => i.code === 'unknown-field' || i.code === 'not-carried'))

// ── edits ──
const model = () => shared.rule.model.value
function setText(text: string) {
  const m = model()
  if (!m || text === props.item.text) return
  shared.apply(update(m, props.item.id, (c) => ({ ...c, text }) as RuleModel), `edit ${props.item.text}`)
}
/** Kamal's operator change: `not <op>` without a not form wraps the condition in a negation, and a second one cancels it. */
function setOperator(op: string) {
  const m = model()
  if (!m || !parts.value) return
  const { text, negate } = withOperator(parts.value, op)
  const cond: RuleModel = { kind: 'cond', id: props.item.id, text }
  const wrapper = negationOf(m, props.item.id)
  shared.apply(
    negate && wrapper
      ? update(m, wrapper.id, () => cond)
      : update(m, props.item.id, () => (negate ? { kind: 'not', id: `not:${props.item.id}`, item: cond } : cond)),
    `operator ${op} on ${props.item.text}`,
  )
}
function negationOf(m: RuleModel, id: string): RuleModel | undefined {
  if (m.kind === 'not') return m.item.id === id ? m : negationOf(m.item, id)
  if (m.kind === 'group') for (const i of m.items) { const hit = negationOf(i, id); if (hit) return hit }
  return undefined
}

const editingText = ref(false)
const draftText = ref('')
function startText() { draftText.value = props.item.text; editingText.value = true }
function commitText() {
  if (!editingText.value) return
  editingText.value = false
  setText(draftText.value.trim())
}
</script>
