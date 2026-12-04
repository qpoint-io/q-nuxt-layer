<!-- RuleRecord (c165 Phase 3): the record a rule was checked against (analysis §3, Clarify: "the input as the thing it
     is"). First, the fields the rule read, each with what the record held, the status of the condition that read
     it, and the context's description; the fields it wanted and didn't find, as empty rows. The whole record is a
     tab away: the `record` slot lets the host draw it as what it is (an audit row, a tool call), else a JSON tree
     with the read fields marked and the missing ones listed. `editable` makes that tab the record's JSON, for a
     bench: a valid edit emits update:record. -->
<template>
  <div class="min-w-0 text-13" :data-rule-record="tab">
    <UxTabGroup v-if="tabs" v-model="tab" :options="[{ value: 'read', label: readLabel }, { value: 'raw', label: rawLabel }]" class="mb-3" />

    <div v-if="tab === 'read'" data-record-read>
      <dl v-if="rows.length" class="m-0 grid grid-cols-1 divide-y divide-stroke">
        <div v-for="r in rows" :key="r.path" class="flex min-w-0 items-baseline gap-3 py-1.5" :data-read="r.path" :data-missing="r.missing ? 'yes' : 'no'">
          <dt class="flex w-2/5 shrink-0 items-baseline gap-1.5">
            <RuleStatus v-if="r.status" :status="r.status" :context="context" :words="words" mark-only size="sm" />
            <code class="truncate font-mono text-12 text-content">{{ r.path }}</code>
          </dt>
          <dd class="m-0 min-w-0 flex-1">
            <span v-if="r.missing" class="rounded-4 border border-dashed border-orange-400 px-1.5 text-12 text-orange-600 dark:text-orange-300">not in this {{ record }}</span>
            <span v-else class="break-words font-mono text-12 font-semi text-content">{{ shownValue(r.value) }}</span>
            <div v-if="r.description" class="truncate text-11 text-content-subtle" :title="r.description">{{ r.description }}</div>
          </dd>
        </div>
      </dl>
      <p v-else class="text-12 text-content-subtle">{{ check.result.value ? 'The rule read no fields of this record.' : 'Not checked yet.' }}</p>
    </div>

    <div v-else data-record-raw>
      <slot name="record" :record="data" :reads="check.reads.value" :missing="check.missing.value">
        <template v-if="editable">
          <UxCodeEditor :model-value="draft" label="Record JSON" :segments="[]" :min-rows="8" @update:model-value="onDraft" />
          <p v-if="jsonError" class="mt-1 font-mono text-12 text-rose-600 dark:text-rose-400">{{ jsonError }}</p>
        </template>
        <UxJsonTree v-else :data="data" :marks="marks" :missing="check.missing.value" :expanded-depth="3" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EvalResponse, Status, TraceNode } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { resolveField } from '$layer/utils/rulekit/lint'
import { allSteps, shownValue as sv } from '$layer/utils/rulekit/deciding'
import { useCheck } from '$layer/utils/rulekit/useCheck'

const props = withDefaults(defineProps<{
  record?: Record<string, unknown>
  rule: string
  trace?: TraceNode
  result?: EvalResponse
  context?: RuleContext
  words?: Partial<Record<Status, string>>
  /** show the two tabs; false shows only what the rule read */
  tabs?: boolean
  /** the whole record's tab as editable JSON */
  editable?: boolean
  readLabel?: string
  rawLabel?: string
}>(), { tabs: true, editable: false, readLabel: 'What the rule read', rawLabel: 'The record' })
const emit = defineEmits<{ 'update:record': [record: Record<string, unknown>] }>()

const tab = ref<'read' | 'raw'>('read')
const data = computed(() => props.record ?? {})
const check = useCheck({ rule: () => props.rule, record: () => (props.trace || props.result ? undefined : props.record), trace: () => props.trace, result: () => props.result })
const record = computed(() => props.context?.words.record ?? 'record')

/** each field read, the status of the condition that read it (the deciding one first), and what the context says of it */
const rows = computed(() => {
  const steps = allSteps(check.root.value).filter((s) => s.kind === 'cond' && s.reads.length)
  const out = check.reads.value.map((r) => {
    const by = steps.find((s) => s.deciding && s.reads.some((x) => x.path === r.path)) ?? steps.find((s) => s.reads.some((x) => x.path === r.path))
    const f = props.context ? resolveField(props.context, r.path)?.field : undefined
    return { ...r, status: by?.status as Status | undefined, description: f?.description }
  })
  // a field the engine said was missing that no condition got to read (it stopped first) still gets its empty row
  for (const m of check.missing.value) if (!out.some((r) => r.path === m)) out.push({ path: m, missing: true, status: 'missing', description: props.context ? resolveField(props.context, m)?.field.description : undefined })
  return out
})
const marks = computed(() => Object.fromEntries(check.reads.value.filter((r) => !r.missing).map((r) => [r.path, { tone: 'grape' as const, note: `read: ${sv(r.value)}` }])))

// the editable JSON
const draft = ref(JSON.stringify(data.value, null, 2))
const jsonError = ref('')
watch(data, (d) => { try { if (JSON.stringify(JSON.parse(draft.value)) === JSON.stringify(d)) return } catch { /* replace a broken draft */ } draft.value = JSON.stringify(d, null, 2); jsonError.value = '' })
function onDraft(text: string) {
  draft.value = text
  try {
    const v = JSON.parse(text)
    if (!v || typeof v !== 'object' || Array.isArray(v)) { jsonError.value = 'A record is a JSON object.'; return }
    jsonError.value = ''
    emit('update:record', v)
  } catch (e) {
    jsonError.value = `This isn't valid JSON: ${e instanceof Error ? e.message : String(e)}`
  }
}
const shownValue = sv
</script>
