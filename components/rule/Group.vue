<!-- RuleGroup (c165 Phase 1): conditions joined by and or or, nested, negated, reordered by drag
     (analysis §5). Draws "all of these" or "any of these" over its items; a `not` reads as a "not" mark in
     front of what it negates. Each row has its actions on hover: not, duplicate, make a group, remove.
     What the host's engine can't run is not offered (its limits: no or, no not, no groups, at most N
     conditions), which is how one builder serves the whole language and qdash's four clauses. -->
<template>
  <div class="min-w-0" :class="depth ? 'rounded-8 border-l-2 border-primary/40 py-1 pl-3' : ''" :data-group="group.id">
    <div v-if="visible.length > 1" class="mb-1 flex items-center gap-1.5 text-12 text-content-subtle">
      <SentenceSelect v-if="shared.limits.value.or && !shared.readonly.value" :model-value="group.op" @update:model-value="(v: string | number) => setOp(String(v) as 'and' | 'or')">
        <option value="and">all</option>
        <option value="or">any</option>
      </SentenceSelect>
      <span v-else class="font-semi text-content">{{ group.op === 'and' ? 'all' : 'any' }}</span>
      <span>of these</span>
    </div>

    <ol class="m-0 flex list-none flex-col gap-1.5 p-0">
      <li
        v-for="({ it, index }, shown) in visible"
        :key="it.id"
        class="group/row relative flex items-start gap-1.5 rounded-8"
        :class="dropAt === index ? 'ring-2 ring-primary/40' : ''"
        @dragover.prevent="onDragOver(index)"
        @dragleave="dropAt = null"
        @drop.prevent="onDrop(index)"
      >
        <span
          v-if="!shared.readonly.value && visible.length > 1"
          draggable="true"
          class="mt-1 cursor-grab select-none text-12 leading-5 text-content-subtle opacity-0 group-hover/row:opacity-100"
          title="Drag to move"
          aria-hidden="true"
          @dragstart="shared.dragging.value = it.id"
          @dragend="shared.dragging.value = undefined"
        >⋮⋮</span>
        <span v-if="shown > 0" class="mt-1 w-7 shrink-0 text-right text-12 text-content-subtle">{{ group.op }}</span>
        <span v-else-if="visible.length > 1" class="w-7 shrink-0" />
        <div class="min-w-0 flex-1">
          <!-- a negation: the mark, then what it negates -->
          <div v-if="it.kind === 'not'" class="flex items-start gap-1.5">
            <button type="button" class="mt-0.5 rounded-full border border-content px-2 text-12 font-semi" title="Remove the not" :disabled="shared.readonly.value" @click="unnegate(it)">not</button>
            <RuleCondition v-if="it.item.kind === 'cond'" :item="it.item" class="flex-1" />
            <RuleGroup v-else-if="it.item.kind === 'group'" :group="it.item" :depth="depth + 1" class="flex-1" />
          </div>
          <RuleCondition v-else-if="it.kind === 'cond'" :item="it">
            <template #actions>
              <RowActions :it="it" />
            </template>
          </RuleCondition>
          <RuleGroup v-else :group="it" :depth="depth + 1" />
        </div>
        <RowActions v-if="it.kind !== 'cond'" :it="it" class="mt-0.5" />
      </li>
    </ol>

    <div v-if="!shared.readonly.value" class="mt-1.5 flex items-center gap-3 text-12" :class="depth ? '' : 'pl-0'">
      <button type="button" class="text-primary hover:underline disabled:text-content-subtle disabled:no-underline" :disabled="full" :title="full ? `The ${shared.context.value?.label ?? 'host'} takes at most ${shared.limits.value.maxConditions} conditions` : ''" @click="addCondition">+ condition</button>
      <button v-if="shared.limits.value.groups" type="button" class="text-primary hover:underline disabled:text-content-subtle" :disabled="full" @click="addGroup">+ group</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, inject, ref } from 'vue'
import { BUILDER } from '$layer/utils/rulekit/builder'
import { fieldsFor } from '$layer/utils/rulekit/context'
import { literalFor } from '$layer/utils/rulekit/operators'
import { find, insertAt, move, print, update, type RuleModel } from '$layer/utils/rulekit/rule-model'

const props = withDefaults(defineProps<{ group: Extract<RuleModel, { kind: 'group' }>; depth?: number }>(), { depth: 0 })
const shared = inject(BUILDER)!

// the rows drawn, with their place in the group (the kind's guard is drawn above the rows, by the builder)
const visible = computed(() => props.group.items.map((it, index) => ({ it, index })).filter(({ it }) => it.id !== shared.guardId.value))
const full = computed(() => !!shared.limits.value.maxConditions && shared.conditions.value >= shared.limits.value.maxConditions)
const root = () => shared.rule.model.value
/** The builder's root is always a group (a one-condition rule gets a group's controls, as Kamal's does). */
const within = (m: RuleModel | undefined): RuleModel => (m && m.kind === 'group' ? m : { kind: 'group', id: props.group.id, op: 'and', items: m ? [m] : [] })
const apply = (next: RuleModel | undefined, why: string) => shared.apply(next, why)

let n = 0
const fresh = (p: string) => `${p}:${Date.now()}:${n++}`
/** A condition new rows start from: the first plain field this kind carries, with a value it has been seen with. */
function seed(): string {
  const ctx = shared.context.value
  const fields = ctx ? fieldsFor(ctx, shared.kind.value).filter((f) => f.path !== ctx.kindField && ['text', 'number', 'flag'].includes(f.type)) : []
  const f = fields[0]
  if (!f) return 'field == "value"'
  const v = f.values?.[0] ?? (f.samples?.[0] !== undefined ? String(f.samples[0]) : f.type === 'number' ? '0' : f.type === 'flag' ? 'true' : '')
  return `${f.path} == ${literalFor(v, f.type)}`
}

function setOp(op: 'and' | 'or') {
  const m = root()
  if (!m || m.kind !== 'group') return
  apply(update(m, props.group.id, (g) => (g.kind === 'group' ? { ...g, op } : g)), `join with ${op}`)
}
function addCondition() {
  const cond: RuleModel = { kind: 'cond', id: fresh('new'), text: seed() }
  const m = within(root())
  apply(insertAt(m, props.group.id, props.group.items.length, cond), `add ${cond.kind}`)
}
function addGroup() {
  const g: RuleModel = { kind: 'group', id: fresh('new-group'), op: props.group.op === 'and' ? 'or' : 'and', items: [{ kind: 'cond', id: fresh('new'), text: seed() }, { kind: 'cond', id: fresh('new'), text: seed() }] }
  apply(insertAt(within(root()), props.group.id, props.group.items.length, g), 'add group')
}
function unnegate(it: Extract<RuleModel, { kind: 'not' }>) {
  const m = root()
  if (m) apply(update(m, it.id, (x) => (x.kind === 'not' ? x.item : x)), 'remove not')
}

// ── drag to reorder (Kamal's move: a placeholder keeps the indices honest) ──
const dropAt = ref<number | null>(null)
function onDragOver(index: number) { if (shared.dragging.value) dropAt.value = index }
function onDrop(index: number) {
  const id = shared.dragging.value
  dropAt.value = null
  shared.dragging.value = undefined
  const m = root()
  if (!id || !m || !find(m, props.group.id)) return
  apply(move(m, id, props.group.id, index), 'move')
}

// ── a row's actions ──
const RowActions = defineComponent({
  props: { it: { type: Object as () => RuleModel, required: true } },
  setup(p) {
    const btn = (label: string, title: string, onClick: () => void) =>
      h('button', { type: 'button', class: 'rounded-4 px-1 text-11 text-content-subtle hover:bg-surface-sunken hover:text-content', title, onClick }, label)
    return () => {
      if (shared.readonly.value) return null
      const it = p.it
      const m = root()
      const items = []
      if (shared.limits.value.not && it.kind !== 'not') items.push(btn('not', 'Negate it', () => m && apply(update(m, it.id, (x) => ({ kind: 'not', id: fresh('not'), item: x })), 'negate')))
      if (!full.value) items.push(btn('copy', 'Duplicate it', () => m && apply(insertAt(within(m), props.group.id, props.group.items.findIndex((x) => x.id === it.id) + 1, { ...it, id: fresh('copy') } as RuleModel), `duplicate ${print(it)}`)))
      if (shared.limits.value.groups && it.kind === 'cond' && !full.value) items.push(btn('group', 'Make it a group', () => m && apply(update(within(m), it.id, (x) => ({ kind: 'group', id: fresh('new-group'), op: props.group.op === 'and' ? 'or' : 'and', items: [x, { kind: 'cond', id: fresh('new'), text: seed() }] })), 'group')))
      items.push(btn('✕', 'Remove it', () => apply(update(within(root()), it.id, () => undefined), `remove ${print(it)}`)))
      return h('span', { class: 'ml-1 inline-flex items-center gap-0.5 opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100' }, items)
    }
  },
})
</script>
