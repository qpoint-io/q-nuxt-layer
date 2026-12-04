<!-- RuleStatus (c165 Phase 1): one of the engine's six statuses as a mark and a word. The word is the
     host's (plan §3 rule 5): pass `context` (its words.status) or `words`; with neither, the engine's own
     name shows in mono, so the kit never says Pass or Fail on its own. The mark's shape carries the
     status without colour (a filled dot, a ring, a dashed ring, a triangle, a dash, a question). -->
<template>
  <component
    :is="variant === 'pill' ? Pill : 'span'"
    v-bind="variant === 'pill' ? { tone: look.pill, size: size === 'lg' ? 'md' : size } : {}"
    class="inline-flex items-center gap-1.5 whitespace-nowrap"
    :class="variant === 'pill' ? '' : [look.text, size === 'sm' ? 'text-12' : size === 'lg' ? 'gap-2.5 text-24 font-bold tracking-tight' : 'text-13']"
    :data-status="status"
    :title="title"
  >
    <svg :class="[look.text, size === 'sm' ? 'w-2.5 h-2.5' : size === 'lg' ? 'w-6 h-6' : 'w-3 h-3']" class="shrink-0" viewBox="0 0 12 12" aria-hidden="true">
      <circle v-if="look.mark === 'fill'" cx="6" cy="6" r="5" fill="currentColor" />
      <circle v-else-if="look.mark === 'ring'" cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle v-else-if="look.mark === 'dash'" cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 1.8" />
      <path v-else-if="look.mark === 'triangle'" d="M6 1.2 11 10.5H1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
      <path v-else-if="look.mark === 'minus'" d="M2 6h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      <template v-else>
        <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="1.3" />
        <path d="M4.6 4.7a1.5 1.5 0 1 1 2 1.4c-.4.2-.6.5-.6.9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
      </template>
    </svg>
    <span v-if="!markOnly" :class="hasWord ? '' : 'font-mono'">{{ word }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed, resolveComponent } from 'vue'
import type { Status } from '$layer/utils/rulekit/engine'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { STATUS_LOOK } from '$layer/utils/rulekit/status'

const props = withDefaults(defineProps<{
  status: Status
  /** the host: its words.status gives the word */
  context?: RuleContext
  /** or the words directly */
  words?: Partial<Record<Status, string>>
  /** 'mark': the mark and the word, inline; 'pill': inside a UxPill */
  variant?: 'mark' | 'pill'
  /** lg: a verdict's headline (RuleVerdict) */
  size?: 'sm' | 'md' | 'lg'
  /** the mark alone, the word as its tooltip */
  markOnly?: boolean
}>(), { variant: 'mark', size: 'md', markOnly: false })

// the layer's pill, resolved so one template serves both variants
const Pill = resolveComponent('UxPill')
const look = computed(() => STATUS_LOOK[props.status] ?? STATUS_LOOK.unknown)
const given = computed(() => props.words?.[props.status] ?? props.context?.words.status[props.status])
const hasWord = computed(() => !!given.value)
const word = computed(() => given.value ?? props.status)
const title = computed(() => (props.markOnly ? word.value : undefined))
</script>
