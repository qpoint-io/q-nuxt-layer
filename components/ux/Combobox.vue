<!-- Lab-local (design c165, the Rule Kit's field picker). Bound for the layer as
     components/ux/Combobox.vue: no lab imports, no relative imports, no
     arbitrary-value classes, no unscoped element selectors. -->
<template>
  <div
    ref="rootEl"
    :class="rootClass"
    :style="rootStyle"
    @focusout="onFocusOut"
  >
    <input
      ref="inputEl"
      v-bind="inputAttrs"
      type="text"
      role="combobox"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      aria-autocomplete="list"
      :aria-expanded="showPanel ? 'true' : 'false'"
      :aria-controls="listId"
      :aria-activedescendant="showPanel && activeIndex >= 0 ? optionId(activeIndex) : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :value="text"
      :placeholder="placeholder"
      :disabled="disabled"
      :class="inputClass"
      :style="inputStyle"
      @input="onInput"
      @focus="onFocus"
      @click="onClick"
      @keydown="onKeydown"
    >

    <div
      v-if="showPanel"
      :class="panelClass"
      @mousedown.prevent
    >
      <div
        :id="listId"
        ref="listEl"
        role="listbox"
        class="relative max-h-72 overflow-y-auto"
        :class="flat.length ? 'py-1' : ''"
      >
        <div
          v-for="sec in sections"
          :key="sec.key"
          :role="sec.group ? 'group' : undefined"
          :aria-labelledby="sec.group ? sec.headerId : undefined"
        >
          <div
            v-if="sec.group"
            :id="sec.headerId"
            role="presentation"
            class="pt-2 pb-1 text-11 font-semi uppercase tracking-wide text-content-subtle"
            :class="padX"
          >
            {{ sec.group }}
          </div>
          <div
            v-for="row in sec.rows"
            :id="optionId(row.index)"
            :key="row.index"
            role="option"
            :aria-selected="row.index === activeIndex ? 'true' : 'false'"
            :aria-disabled="row.option.disabled ? 'true' : undefined"
            :title="rowTitle(row.option)"
            :class="rowClass(row)"
            @mousemove="hover(row)"
            @click="choose(row.option)"
          >
            <slot
              name="option"
              :option="row.option"
              :active="row.index === activeIndex"
              :selected="row.option.value === committed"
            >
              <span
                class="min-w-0 flex-auto truncate"
                :class="[mono ? 'font-mono' : '', row.option.value === committed ? 'font-semi text-content' : 'text-content']"
              >{{ labelOf(row.option) }}</span>
              <span
                v-if="row.option.detail"
                class="min-w-0 flex-initial truncate text-right text-content-subtle"
                :class="size === 'sm' ? 'text-11' : 'text-12'"
              >{{ row.option.detail }}</span>
            </slot>
          </div>
        </div>
      </div>

      <div
        v-if="!flat.length"
        role="status"
        class="py-1.5 text-content-subtle"
        :class="[padX, size === 'sm' ? 'text-12' : 'text-13']"
      >
        <slot name="empty" :text="text">{{ emptyText }}</slot>
      </div>

      <div
        v-if="hidden > 0"
        class="border-t border-stroke py-1 text-11 text-content-subtle"
        :class="padX"
      >
        {{ flat.length }} of {{ matchCount }} shown; type to narrow
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// UxCombobox: a text input with a filtered suggestion list. Choose an option
// from the catalog, or (allowFree) type any value. Built for the Rule Kit's
// field picker (design c165); general purpose.
//
// Commit model. modelValue is the committed value; the text in the box is a
// draft until it commits: choosing an option, Enter, Tab, or blur. Typing
// emits `input` only. With allowFree off, a draft that matches no option
// reverts on commit.
//
// The list filters by the draft once you type. On focus it filters by the
// text only if that text is not itself an option: a committed option opens
// the full list with it highlighted, so you can pick another.
//
// Ranking: exact match, then starts-with, then contains, on label or value,
// case-insensitive. maxItems caps the rows after ranking; grouped options sit
// under their group header, groups in the order they first appear.
//
// Typing highlights the best match, so Enter or Tab completes it. To commit
// the typed text as is, press Escape (closes the list) and then Enter.
//
// Attributes other than class and style (aria-label, name, id, data-*) go to
// the input, not the wrapper.
import { computed, nextTick, onMounted, ref, useAttrs, useId, watch } from 'vue'

export interface ComboboxOption {
  value: string
  label?: string
  detail?: string
  group?: string
  disabled?: boolean
}

interface Row { option: ComboboxOption, index: number }
interface Section { key: string, group?: string, headerId: string, rows: Row[] }

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The committed value. */
  modelValue?: string
  /** The catalog: value, optional label, detail (dimmed, right), group, disabled. */
  options?: ComboboxOption[]
  placeholder?: string
  /** Typed text that matches no option can be committed. Off: it reverts. */
  allowFree?: boolean
  /** Size the input to its text in ch (min 4), to sit inside a sentence row. Otherwise full width. */
  inline?: boolean
  /** Monospace input and option labels (paths, identifiers). */
  mono?: boolean
  size?: 'sm' | 'md'
  /** Most rows shown at once; a footer counts the rest. */
  maxItems?: number
  openOnFocus?: boolean
  /** The row shown when nothing matches (the `empty` slot replaces it). */
  emptyText?: string
  /** Rose border and aria-invalid. */
  invalid?: boolean
  disabled?: boolean
  autofocus?: boolean
}>(), {
  modelValue: '',
  options: () => [],
  placeholder: '',
  allowFree: true,
  inline: false,
  mono: false,
  size: 'md',
  maxItems: 50,
  openOnFocus: true,
  emptyText: 'No matches',
  invalid: false,
  disabled: false,
  autofocus: false,
})

const emit = defineEmits<{
  /** On commit only: choosing an option, Enter, Tab, or blur with changed text. */
  'update:modelValue': [value: string]
  /** The option chosen (by click, Enter, Tab, or typing its value exactly). */
  select: [option: ComboboxOption]
  /** The live text, every keystroke. */
  input: [text: string]
}>()

const attrs = useAttrs()
const rootStyle = computed(() => attrs.style as any)
const inputAttrs = computed(() => {
  const { class: _c, style: _s, ...rest } = attrs
  return rest
})

const base = `cbx-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const listId = `${base}-list`
const optionId = (i: number) => `${base}-opt-${i}`

const rootEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLElement | null>(null)

// committed mirrors modelValue but updates the moment we emit, so a commit
// followed at once by blur (Tab) doesn't emit twice before the parent re-renders.
const committed = ref(props.modelValue ?? '')
const text = ref(committed.value)
const open = ref(false)
const dirty = ref(false)
const activeIndex = ref(-1)

watch(() => props.modelValue, (v) => {
  committed.value = v ?? ''
  text.value = committed.value
  dirty.value = false
})

// ── Matching ────────────────────────────────────────────────────────────

const labelOf = (o: ComboboxOption) => o.label ?? o.value

function findExact(t: string): ComboboxOption | undefined {
  if (!t) return undefined
  const byValue = props.options.find(o => o.value === t)
  if (byValue) return byValue
  const lc = t.toLowerCase()
  return props.options.find(o => o.value.toLowerCase() === lc || labelOf(o).toLowerCase() === lc)
}

const query = computed(() => {
  if (dirty.value) return text.value.trim()
  return findExact(text.value) ? '' : text.value.trim()
})

// 0 exact, 1 starts-with, 2 contains, -1 no match.
function tier(o: ComboboxOption, q: string): number {
  let best = -1
  for (const s of [labelOf(o).toLowerCase(), o.value.toLowerCase()]) {
    const t = s === q ? 0 : s.startsWith(q) ? 1 : s.includes(q) ? 2 : -1
    if (t >= 0 && (best < 0 || t < best)) best = t
  }
  return best
}

const ranked = computed<ComboboxOption[]>(() => {
  const q = query.value.toLowerCase()
  if (!q) return props.options
  const tiers: ComboboxOption[][] = [[], [], []]
  for (const o of props.options) {
    const t = tier(o, q)
    if (t >= 0) tiers[t]!.push(o)
  }
  return tiers.flat()
})

const matchCount = computed(() => ranked.value.length)
const hidden = computed(() => Math.max(0, matchCount.value - props.maxItems))

const sections = computed<Section[]>(() => {
  const shown = ranked.value.slice(0, Math.max(0, props.maxItems))
  const order: string[] = []
  const byKey = new Map<string, ComboboxOption[]>()
  for (const o of shown) {
    const key = o.group ?? ''
    if (!byKey.has(key)) { byKey.set(key, []); order.push(key) }
    byKey.get(key)!.push(o)
  }
  let i = 0
  return order.map((key, g) => ({
    key: `g${g}:${key}`,
    group: key || undefined,
    headerId: `${base}-grp-${g}`,
    rows: byKey.get(key)!.map(option => ({ option, index: i++ })),
  }))
})

// Display order, which keyboard movement and activeIndex follow.
const flat = computed<ComboboxOption[]>(() => sections.value.flatMap(s => s.rows.map(r => r.option)))

const showPanel = computed(() => open.value && !props.disabled && props.options.length > 0)

// ── Highlight ───────────────────────────────────────────────────────────

function firstEnabled(): number {
  return flat.value.findIndex(o => !o.disabled)
}

function resetActive() {
  if (query.value) {
    activeIndex.value = firstEnabled()
  } else {
    activeIndex.value = flat.value.findIndex(o => o.value === committed.value && !o.disabled)
  }
}

function move(delta: 1 | -1) {
  const n = flat.value.length
  if (!n || firstEnabled() < 0) return
  let i = activeIndex.value
  if (i < 0) i = delta > 0 ? -1 : n
  for (let step = 0; step < n; step++) {
    i = (i + delta + n) % n
    if (!flat.value[i]!.disabled) { activeIndex.value = i; return }
  }
}

function hover(row: Row) {
  if (!row.option.disabled) activeIndex.value = row.index
}

watch([activeIndex, showPanel], async () => {
  if (!showPanel.value || activeIndex.value < 0) return
  await nextTick()
  const list = listEl.value
  const el = list?.querySelector<HTMLElement>(`#${optionId(activeIndex.value)}`)
  if (!list || !el) return
  const top = el.offsetTop
  const bottom = top + el.offsetHeight
  if (top < list.scrollTop) list.scrollTop = top
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
})

// ── Open, close, commit ─────────────────────────────────────────────────

function openList() {
  if (props.disabled) return
  if (!open.value) {
    open.value = true
    resetActive()
  }
}

function close() {
  open.value = false
  activeIndex.value = -1
}

function commitValue(v: string) {
  if (v === committed.value) return
  committed.value = v
  emit('update:modelValue', v)
}

function choose(o: ComboboxOption) {
  if (o.disabled) return
  text.value = o.value
  dirty.value = false
  close()
  commitValue(o.value)
  emit('select', o)
}

function revert() {
  text.value = committed.value
  dirty.value = false
}

function commitText() {
  const t = text.value
  if (t === committed.value) { dirty.value = false; return }
  const exact = findExact(t)
  if (exact && !exact.disabled) { choose(exact); return }
  if (props.allowFree) {
    dirty.value = false
    commitValue(t)
  } else {
    revert()
  }
}

// ── Events ──────────────────────────────────────────────────────────────

function onInput(e: Event) {
  text.value = (e.target as HTMLInputElement).value
  dirty.value = true
  emit('input', text.value)
  open.value = !props.disabled
  resetActive()
}

function onFocus() {
  dirty.value = false
  if (props.openOnFocus) openList()
}

// Reopens after Escape. With openOnFocus off, the list waits for typing or ArrowDown.
function onClick() {
  if (props.openOnFocus) openList()
}

function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as Node | null
  if (next && rootEl.value?.contains(next)) return
  close()
  commitText()
}

function onKeydown(e: KeyboardEvent) {
  if (props.disabled) return
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      if (!showPanel.value) openList()
      else move(1)
      break
    case 'ArrowUp':
      e.preventDefault()
      if (!showPanel.value) openList()
      else move(-1)
      break
    case 'Enter': {
      const o = showPanel.value && activeIndex.value >= 0 ? flat.value[activeIndex.value] : undefined
      if (o) {
        e.preventDefault()
        choose(o)
      } else {
        if (showPanel.value) e.preventDefault()
        close()
        commitText()
      }
      break
    }
    case 'Escape':
      if (showPanel.value) {
        e.preventDefault()
        e.stopPropagation()
        close()
      } else if (text.value !== committed.value) {
        e.preventDefault()
        e.stopPropagation()
        revert()
      }
      break
    case 'Tab': {
      // Completes the highlight, unless it is only the committed option shown
      // on focus: tabbing through a form must not re-choose (and emit) it.
      const o = showPanel.value && activeIndex.value >= 0 ? flat.value[activeIndex.value] : undefined
      if (o && (dirty.value || o.value !== committed.value)) choose(o)
      else { close(); commitText() }
      break
    }
  }
}

onMounted(() => {
  if (props.autofocus) inputEl.value?.focus()
})

defineExpose({
  focus: () => inputEl.value?.focus(),
  blur: () => inputEl.value?.blur(),
})

// ── Look ────────────────────────────────────────────────────────────────

const padX = computed(() => (props.size === 'sm' ? 'px-2.5' : 'px-3'))

const rootClass = computed(() => [
  'relative',
  props.inline ? 'inline-block align-middle' : 'block w-full',
  attrs.class as any,
])

const inputClass = computed(() => [
  'block rounded-8 border bg-surface text-content placeholder:text-content-subtle focus:outline-none focus:ring-2',
  props.inline ? '' : 'w-full',
  props.mono ? 'font-mono' : '',
  props.size === 'sm' ? 'px-2 py-0.5 text-12' : 'px-2.5 py-1 text-13',
  props.invalid
    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/30'
    : 'border-stroke focus:border-stroke focus:ring-primary/30',
  props.disabled ? 'opacity-50 cursor-not-allowed' : '',
])

// Inline: width in ch of the input's own font, plus its padding and border.
const inputStyle = computed(() => {
  if (!props.inline) return undefined
  const chars = Math.max(4, (text.value || props.placeholder || '').length) + 1
  const pad = props.size === 'sm' ? '1rem' : '1.25rem'
  return { width: `calc(${chars}ch + ${pad} + 2px)` }
})

const panelClass = computed(() => [
  'absolute left-0 top-full z-40 mt-1 min-w-full overflow-hidden rounded-8 border border-stroke bg-surface shadow-lg',
  props.inline ? 'w-max max-w-lg' : 'w-full',
])

function rowClass(row: Row) {
  return [
    'flex items-baseline gap-3 select-none',
    padX.value,
    props.size === 'sm' ? 'py-1 text-12' : 'py-1.5 text-13',
    row.index === activeIndex.value ? 'bg-primary/10' : '',
    row.option.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
  ]
}

function rowTitle(o: ComboboxOption) {
  return o.detail ? `${labelOf(o)} · ${o.detail}` : labelOf(o)
}
</script>
