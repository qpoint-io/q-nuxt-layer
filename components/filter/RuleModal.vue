<!-- FilterRuleModal (design c165 Phase 2, 2026-11-23): the filter's builder, the contents of the modal the bar's
     Filter button opens in rule mode (c165 C8: in place of FilterOldManage). The rule as a builder, the source a
     switch away; with `records`, the draft's own count before it applies. Nothing applies until Apply. The time
     window stays on the bar (C9). -->
<template>
  <div class="w-full p-6" style="width: 760px; max-width: calc(100vw - 2rem)" data-filter-rule-modal>
    <div class="mb-3 flex items-center justify-between gap-4">
      <h3 class="m-0 text-20 font-bold text-content">Filter</h3>
      <UxTabGroup v-model="mode" :options="MODES" />
    </div>
    <RuleBuilder v-if="mode === 'builder'" v-model="draft" :context="context" />
    <RuleEditor v-else v-model="draft" :context="context" :min-rows="4" />
    <div v-if="countLine" class="mt-3 text-12 text-content-muted" data-filter-rule-count>{{ countLine }}</div>
    <div class="mt-5 flex items-center justify-between">
      <button type="button" class="text-13 text-content-muted hover:text-content" @click="draft = ''">Clear all</button>
      <div class="flex gap-2">
        <UxButton kind="stroke" class="h-9 text-14 font-med" @click="$emit('close')">Cancel</UxButton>
        <UxButton class="h-9 text-14 font-med" :disabled="draft === rule" data-filter-rule-apply @click="$emit('apply', draft)">Apply</UxButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { useRuleEngine } from '$layer/utils/rulekit/inject'
import { evaluateRows, summarize, unknownLine } from '$layer/utils/rulekit/filter'

const props = withDefaults(defineProps<{
  rule: string
  context?: RuleContext
  /** the rows as the rule reads them: the draft is counted against them before it applies */
  records?: Record<string, unknown>[]
  rowWord?: string
}>(), { rowWord: 'row' })
defineEmits<{ close: []; apply: [rule: string] }>()

const MODES = [{ value: 'builder', label: 'Builder' }, { value: 'source', label: 'Source' }]
const draft = ref(props.rule)
const mode = ref<'builder' | 'source'>('builder')

const engine = useRuleEngine()
const countLine = shallowRef('')
watch(draft, async (text) => {
  if (!engine || !props.records) return
  const res = await evaluateRows(engine, text, props.records)
  if (text !== draft.value) return
  if (!res.ok) { countLine.value = 'The rule doesn\'t parse yet.'; return }
  const s = summarize(res.verdicts)
  countLine.value = `This would show ${s.shown} of ${s.total} ${props.rowWord}s${s.unknown ? `; ${unknownLine(s, props.rowWord)}` : ''}.`
}, { immediate: true })
</script>
