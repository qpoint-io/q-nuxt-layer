<!-- RuleTraceStep (c165 Phase 3): one step of RuleTrace, and its steps. Internal to RuleTrace. -->
<template>
  <div class="min-w-0" :data-step="step.id" :data-status="step.status" :data-deciding="step.deciding ? 'yes' : 'no'">
    <!-- a condition -->
    <div v-if="step.kind === 'cond'" class="flex items-start gap-2 rounded-6 px-1 py-0.5" :class="[dim ? 'opacity-55' : '', selected === step.id ? 'bg-primary/10' : '']" role="button" tabindex="0" @click="$emit('select', step.id)" @keydown.enter="$emit('select', step.id)">
      <RuleStatus :status="step.status" :context="context" :words="words" mark-only class="mt-1" />
      <div class="min-w-0">
        <RuleText :rule="step.text" class="text-12" />
        <div v-for="r in step.reads" :key="r.path" class="text-12" :class="r.missing ? 'text-orange-600 dark:text-orange-300' : 'text-content-muted'">
          <template v-if="r.missing">Can't tell: this {{ record }} has no <code class="font-mono">{{ r.path }}</code></template>
          <template v-else><code class="font-mono">{{ r.path }}</code> is <span class="font-mono font-semi text-content">{{ shownValue(r.value) }}</span> here</template>
        </div>
        <div v-if="step.mismatch" class="text-12 text-rose-600 dark:text-rose-400" :title="step.mismatch.title" data-mismatch>{{ step.mismatch.text }}</div>
        <div v-if="firstPruned" class="text-11 text-content-subtle">{{ prunedWords }}</div>
      </div>
    </div>

    <!-- not, and/or -->
    <template v-else>
      <div class="flex items-center gap-2 rounded-6 px-1 py-0.5" :class="[dim ? 'opacity-55' : '', selected === step.id ? 'bg-primary/10' : '']">
        <RuleStatus :status="step.status" :context="context" :words="words" mark-only />
        <span class="text-12 font-semi text-content">{{ label }}</span>
        <span v-if="step.kind !== 'not'" class="text-12 text-content-subtle">{{ count }} {{ count === 1 ? 'condition' : 'conditions' }}</span>
        <button v-if="foldable" type="button" class="text-12 text-primary hover:underline" :data-fold="expanded ? 'open' : 'folded'" @click="expanded = !expanded">{{ expanded ? 'fold' : foldLine }}</button>
      </div>
      <div v-if="expanded" class="ml-2 mt-0.5 flex flex-col gap-0.5 border-l-2 pl-3" :class="rail">
        <RuleTraceStep v-for="i in step.items" :key="i.id" :step="i" :context="context" :words="words" :open="open" :depth="depth + 1" :selected="selected" :parent-pruned="step.status === 'pruned'" @select="(id: string) => $emit('select', id)" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Status } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { allSteps, shownValue as sv, type Step } from '$layer/utils/rulekit/deciding'

const props = withDefaults(defineProps<{
  step: Step
  context?: RuleContext
  words?: Partial<Record<Status, string>>
  open: 'deciding' | 'all'
  depth: number
  selected?: string
  parentPruned?: boolean
}>(), { parentPruned: false })
defineEmits<{ select: [id: string] }>()

const record = computed(() => props.context?.words.record ?? 'record')
const label = computed(() => (props.step.kind === 'and' ? 'All of these' : props.step.kind === 'or' ? 'Any of these' : 'Not'))
const count = computed(() => allSteps(props.step).filter((s) => s.kind === 'cond').length)
/** off the deciding path: dimmed, and a group folds */
const dim = computed(() => props.open === 'deciding' && !props.step.deciding && props.depth > 0)
const foldable = computed(() => props.open === 'deciding' && !props.step.deciding && props.depth > 0)
const expanded = ref(props.open === 'all' || props.step.deciding || props.depth === 0)
watch(() => [props.open, props.step.deciding] as const, ([o, d]) => { expanded.value = o === 'all' || d || props.depth === 0 })
const foldLine = computed(() => (props.step.status === 'pruned' ? 'not checked' : 'didn\'t decide'))
/** "not checked" is said once, at the top of a branch the engine skipped */
const firstPruned = computed(() => props.step.status === 'pruned' && !props.parentPruned)
const prunedWords = computed(() => props.context?.words.sentence.pruned ?? 'Not checked: the result was already decided.')
const RAIL: Record<Status, string> = {
  passed: 'border-grape-400/60', failed: 'border-stroke-strong', missing: 'border-orange-400/60', error: 'border-rose-400/60', pruned: 'border-stroke', unknown: 'border-orange-400/40',
}
const rail = computed(() => RAIL[props.step.status] ?? 'border-stroke')
const shownValue = sv
</script>
