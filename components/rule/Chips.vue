<!-- RuleChips (c165 Phase 1): a rule's simple form, the filter bar (analysis §6; call C6). v-model is the
     rule. A flat `and` of `field == value`, `!=`, `in [values]` and `not in [values]` draws as chips, a key
     over its value, as the layer's filter columns do; several values under one key are one chip. Whatever
     else the rule says is one chip carrying its own text, which emits `open` so the host can open the
     builder: a rule too rich for chips is shown, never dropped. Each edit re-prints the rule in the order it
     was written and is checked by the engine before it becomes the string. -->
<template>
  <div class="inline-flex flex-wrap items-stretch gap-2" :data-rule-chips="view.shape">
    <template v-for="(item, i) in items" :key="i">
      <!-- a chip: its key over its values -->
      <div v-if="item.kind === 'chip'" class="flex min-w-0 flex-col rounded-8 border border-stroke bg-surface" :data-chip="item.chip.field">
        <div class="flex h-6 items-center justify-between gap-2 border-b-2 border-stroke-strong px-3 text-13 font-med text-content-subtle">
          <span class="truncate font-mono text-12">{{ label(item.chip.field) }}:</span>
          <button v-if="!readonly" type="button" class="text-content-subtle hover:text-content" :aria-label="`Remove ${item.chip.field}`" @click="removeAt(i)"><UxIcon id="x" class="w-3.5" /></button>
        </div>
        <UxPopover align="left" :wide="true">
          <template #trigger>
            <span class="flex items-center gap-1.5 whitespace-nowrap px-3 py-1 text-13 font-bold text-content hover:bg-surface-sunken" :data-chip-values="item.chip.values.length">
              <UxIcon v-if="item.chip.negated" id="no" class="w-3 shrink-0" />
              <span class="truncate">{{ item.chip.values.length ? item.chip.values.map((v) => shown(item.chip.field, v)).join(', ') : 'choose…' }}</span>
              <UxIcon v-if="!readonly" id="down-arrow" class="w-3 shrink-0 text-content-subtle" />
            </span>
          </template>
          <div v-if="!readonly" class="p-2 text-13">
            <div class="mb-2 flex items-center gap-1 rounded-8 bg-surface-sunken p-0.5 text-12">
              <button type="button" class="flex-1 rounded-4 py-0.5" :class="!item.chip.negated ? 'bg-surface font-semi shadow-sm' : 'text-content-muted'" @click="setNegated(i, false)">is</button>
              <button type="button" class="flex-1 rounded-4 py-0.5" :class="item.chip.negated ? 'bg-surface font-semi shadow-sm' : 'text-content-muted'" @click="setNegated(i, true)">is not</button>
            </div>
            <ul class="m-0 max-h-60 list-none overflow-y-auto p-0">
              <li v-for="v in choicesFor(item.chip)" :key="v">
                <label class="flex cursor-pointer items-center gap-2 rounded-4 px-2 py-1 hover:bg-primary/10">
                  <input type="checkbox" class="rounded-4" :checked="item.chip.values.includes(v)" @change="toggleValue(i, v)">
                  <span class="truncate">{{ shown(item.chip.field, v) }}</span>
                </label>
              </li>
            </ul>
            <form class="mt-2 flex gap-1" @submit.prevent="addTyped(i)">
              <input v-model="typed" type="text" class="min-w-0 flex-1 rounded-4 border border-stroke bg-surface px-2 py-0.5 text-12" placeholder="another value">
              <button type="submit" class="rounded-4 px-2 text-12 text-primary hover:bg-primary/10">add</button>
            </form>
          </div>
        </UxPopover>
      </div>

      <!-- the rest: its own text, never dropped -->
      <button
        v-else
        type="button"
        class="flex min-w-0 max-w-md flex-col rounded-8 border border-dashed border-stroke-strong bg-surface text-left hover:border-primary"
        :title="'Too rich for the bar: open the builder'"
        data-chip-text
        @click="emit('open')"
      >
        <span class="flex h-6 items-center border-b-2 border-stroke-strong px-3 text-13 font-med text-content-subtle">and:</span>
        <span class="line-clamp-2 px-3 py-1 text-12"><RuleText :rule="item.text" /></span>
      </button>
    </template>

    <!-- add a key -->
    <UxPopover v-if="!readonly" align="left" :wide="true">
      <template #trigger>
        <span class="flex h-full items-center gap-1.5 rounded-8 border-2 border-blue bg-blue/10 px-3 py-1 text-13 font-bold hover:bg-surface" data-chips-add>
          <UxIcon id="plus" class="w-3" /> {{ items.length ? 'Add' : 'Add filter' }}
        </span>
      </template>
      <template #default="{ close }">
        <div class="p-2">
          <div class="mb-1 text-11 uppercase tracking-wide text-content-subtle">Filter by</div>
          <RuleFieldPicker model-value="" :context="context" :kind="kind" placeholder="a field" @update:model-value="(f: string) => { startChip(f); close() }" />
        </div>
      </template>
    </UxPopover>

    <span v-if="refused" class="self-center text-12 text-rose-600 dark:text-rose-400">{{ refused }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, toRef, watch } from 'vue'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { fieldAt } from '$layer/utils/rulekit/context'
import { chipsOf, printItems, type Chip, type ChipItem } from '$layer/utils/rulekit/chips'
import { useRule } from '$layer/utils/rulekit/useRule'

const props = withDefaults(defineProps<{
  context?: RuleContext
  /** the kind the bar's rows are, when the context has kinds */
  kind?: string
  /** more values to offer for a field, from the page's own rows (a page's register({ suggest })) */
  suggest?: (field: string) => string[]
  /** write "is not" so a row without the field passes, as today's filter does (c165 C7): `(model ?? "") != "x"` */
  missingPasses?: boolean
  /** how a value reads, when the rule holds an id (qdash's `?agent=` eid → the agent's name); display only */
  formatValue?: (field: string, value: string) => string
  readonly?: boolean
}>(), { readonly: false })

const modelValue = defineModel<string>({ default: '' })
const emit = defineEmits<{ open: []; refused: [message: string] }>()

const rule = useRule(modelValue, { context: toRef(props, 'context') })
const view = computed(() => chipsOf(rule.shown.value?.ast, rule.grouped.value))

// a chip added in the bar has no value yet; it lives here until one is chosen, then the rule holds it
const pending = shallowRef<Chip | null>(null)
watch(modelValue, () => { refused.value = undefined })
const items = computed<ChipItem[]>(() => (!modelValue.value.trim() ? [] : view.value.items).concat(pending.value ? [{ kind: 'chip', chip: pending.value }] : []))

const refused = ref<string>()
async function commit(next: ChipItem[]) {
  const text = printItems(next, props.context, { missingPasses: props.missingPasses })
  if (text && rule.engine) {
    const r = await rule.engine.parse(text)
    if (!r.ok) { refused.value = `That doesn't parse, so the filter wasn't changed.`; emit('refused', refused.value); return }
  }
  pending.value = null
  rule.replace(text)
}

const label = (field: string) => field
const shown = (field: string, v: string) => props.formatValue?.(field, v) ?? v
const withChip = (i: number, fn: (c: Chip) => Chip | null) => {
  const next = items.value.flatMap((it, j) => {
    if (j !== i || it.kind !== 'chip') return [it]
    const c = fn(it.chip)
    return c ? [{ kind: 'chip' as const, chip: c }] : []
  })
  return commit(next)
}
const removeAt = (i: number) => (pending.value && i === items.value.length - 1 ? (pending.value = null) : commit(items.value.filter((_, j) => j !== i)))
const setNegated = (i: number, negated: boolean) => (isPending(i) ? (pending.value = { ...pending.value!, negated }) : withChip(i, (c) => ({ ...c, negated })))
const isPending = (i: number) => !!pending.value && i === items.value.length - 1

function toggleValue(i: number, v: string) {
  withChip(i, (c) => {
    // a field that takes one value at a time (an endpoint's ?agent=): choosing replaces
    if (props.context && fieldAt(props.context, c.field)?.single) return c.values.includes(v) ? null : { ...c, values: [v], raws: undefined }
    const at = c.values.indexOf(v)
    const values = at >= 0 ? c.values.filter((x) => x !== v) : [...c.values, v]
    const raws = at >= 0 ? c.raws?.filter((_, j) => j !== at) : c.raws && [...c.raws, undefined]
    return values.length ? { ...c, values, raws } : null
  })
}
const typed = ref('')
function addTyped(i: number) {
  const v = typed.value.trim()
  typed.value = ''
  if (v) toggleValue(i, v)
}
function startChip(field: string) {
  if (!field) return
  pending.value = { field, negated: false, values: [] }
}

function choicesFor(c: Chip): string[] {
  const f = props.context ? fieldAt(props.context, c.field) : undefined
  const seen = new Set<string>()
  return [...c.values, ...(f?.values ?? []), ...(f?.samples ?? []).map(String), ...(props.suggest?.(c.field) ?? [])].filter((v) => !seen.has(v) && seen.add(v))
}
</script>
