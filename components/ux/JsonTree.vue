<!--
  UxJsonTree: a small recursive, collapsible JSON tree.

  Extracted from qdash: ../qcontrol/crates/qdash/ui/app/components/lib/JsonTree.vue
  @ 5c9175fa6 (branch feat/new-pages), itself ported from
  ui/app/components/live/JsonTree.vue @ c8152d9a. Built lab-local for design
  c165 (Rule Kit UI, Phase 1); it moves to the layer as components/ux/JsonTree.vue
  (same tag), so it follows the layer's authoring rules: no lab or relative
  imports, no arbitrary-value classes, no unscoped selectors.

  Kept from qdash: containers open to `expandedDepth` and show a child-count
  badge while collapsed; new data re-collapses to the default depth; a root
  whose serialized form exceeds the size guard renders as a plain <pre>, since
  a tree of that size would cost more than it reveals.

  Added for the Rule Kit's input record (c165 analysis §5, RuleRecord):
  - `marks`, keyed by dotted path (`file.name`, `items.0.name`), tint a row and
    put a note after its value.
  - `missing`, dotted paths the consumer expected and the data lacks, drawn as
    empty rows under their deepest existing parent (at the root, with the whole
    path as the key, when no parent exists).
  - `selected` rings one row; a key click emits `select(path)` when the
    consumer listens. Without a listener a click on the head toggles, as before.
  Containers on the way to a mark, a missing path or the selection open by
  default. Values that are not plain JSON (undefined, Date, Map, functions,
  bigint, circular references) render as honest leaves instead of breaking.
-->
<script setup lang="ts">
import { computed, getCurrentInstance, inject, provide, ref, toRaw, watch } from 'vue'
import type { ComputedRef } from 'vue'

type Tone = 'grape' | 'leaf' | 'warn' | 'grey'
interface Mark { tone?: Tone, note?: string }
interface MissingRow { key: string, path: string }
interface Ancestor { obj: object, path: string }
type Kind = 'object' | 'array' | 'leaf'

const props = withDefaults(
  defineProps<{
    data: unknown
    name?: string | null
    depth?: number
    expandedDepth?: number
    /** Dotted path of this node; set by the recursion. A root may set it to scope marks to a sub-record. */
    path?: string
    marks?: Record<string, Mark>
    missing?: string[]
    selected?: string
  }>(),
  { name: null, depth: 0, expandedDepth: 2, path: '' },
)

const emit = defineEmits<{ select: [path: string] }>()

const OVERSIZE_LIMIT_BYTES = 200_000
const ANCESTORS = 'ux-json-tree:ancestors'

const TONE_BG: Record<Tone, string> = {
  grape: 'bg-grape-500/10',
  leaf: 'bg-leaf-500/10',
  warn: 'bg-orange-500/10',
  grey: 'bg-grey-500/10',
}

function kindOf(v: unknown): Kind {
  if (Array.isArray(v)) return 'array'
  if (typeof v === 'object' && v !== null && Object.prototype.toString.call(v) === '[object Object]') return 'object'
  return 'leaf'
}

function hasOwn(o: object, k: string) {
  return Object.prototype.hasOwnProperty.call(o, k)
}

const kind = computed(() => kindOf(props.data))

// Circular references: each container passes its ancestors down, and a value
// that is one of them renders as a leaf naming where it points.
const parentChain = props.depth === 0 ? null : inject<ComputedRef<Ancestor[]> | null>(ANCESTORS, null)
const raw = computed(() => (kind.value === 'leaf' ? null : toRaw(props.data as object)))
const circularTo = computed<string | null>(() => {
  const r = raw.value
  if (!r || !parentChain) return null
  const hit = parentChain.value.find(a => a.obj === r)
  return hit ? hit.path : null
})
const isContainer = computed(() => raw.value !== null && circularTo.value === null)
const isArray = computed(() => isContainer.value && kind.value === 'array')
provide(
  ANCESTORS,
  computed<Ancestor[]>(() => {
    const base = parentChain?.value ?? []
    return isContainer.value && raw.value ? [...base, { obj: raw.value, path: props.path }] : base
  }),
)

const entries = computed<Array<[string, unknown]>>(() => {
  if (!isContainer.value) return []
  // Array.from fills holes in sparse arrays, so every row has a value.
  if (isArray.value) return Array.from(props.data as unknown[], (value, index) => [String(index), value])
  return Object.entries(props.data as Record<string, unknown>)
})
const childBadge = computed(() =>
  isArray.value ? `[${entries.value.length}]` : `{${entries.value.length}}`,
)

function childPath(key: string) {
  return props.path ? `${props.path}.${key}` : key
}

// Missing paths drawn in this node: those whose deepest existing parent is
// this container. One whose next segment exists as a container is left to
// that child; one that runs into a leaf is drawn here with the rest of its path.
const missingHere = computed<MissingRow[]>(() => {
  const list = props.missing
  if (!list?.length) return []
  const prefix = props.path ? `${props.path}.` : ''
  const rows: MissingRow[] = []
  for (const full of list) {
    if (!full || (prefix && !full.startsWith(prefix))) continue
    const rest = full.slice(prefix.length)
    if (!rest) continue
    if (!isContainer.value) {
      // Nothing can hold the row; only a leaf root draws it, below itself.
      if (props.depth === 0) rows.push({ key: rest, path: full })
      continue
    }
    const [first = '', ...more] = rest.split('.')
    const container = props.data as Record<string, unknown>
    if (!hasOwn(container, first)) {
      rows.push({ key: rest, path: full })
      continue
    }
    if (!more.length) continue // present after all: the data's own row shows it
    if (kindOf(container[first]) !== 'leaf') continue // the child draws it, deeper
    rows.push({ key: rest, path: full })
  }
  return rows
})

const isEmpty = computed(() => entries.value.length === 0 && missingHere.value.length === 0)

// Open by default to expandedDepth, and wherever a mark, a missing path or the
// selection sits below this container.
const forcedOpen = computed(() => {
  if (!isContainer.value) return false
  const prefix = props.path ? `${props.path}.` : ''
  const hit = (p: string) => p.length > prefix.length && p.startsWith(prefix)
  if (props.marks && Object.keys(props.marks).some(hit)) return true
  if (props.missing?.some(hit)) return true
  return !!props.selected && hit(props.selected)
})
const defaultOpen = () => props.depth < props.expandedDepth || forcedOpen.value
const open = ref(defaultOpen())
function toggle() {
  if (!isEmpty.value) open.value = !open.value
}

// Selecting a new record re-collapses deep nodes to the default depth.
watch(() => props.data, () => { open.value = defaultOpen() })
watch(() => props.expandedDepth, () => { open.value = defaultOpen() })
watch(forcedOpen, (v) => { if (v) open.value = true })

// Keys select only when someone listens; otherwise a head click toggles, as in qdash.
const instance = getCurrentInstance()
const selectable = Boolean(instance?.vnode.props?.onSelect)
const childListeners = selectable ? { select: (p: string) => emit('select', p) } : {}
const canSelect = computed(() => selectable && props.path !== '')
function select(p: string) {
  emit('select', p)
}

function markFor(p: string): Mark | undefined {
  return p ? props.marks?.[p] : undefined
}
function rowClass(p: string) {
  const m = markFor(p)
  return [
    m ? (TONE_BG[m.tone ?? 'grape'] ?? TONE_BG.grape) : '',
    p && props.selected === p ? 'ring-1 ring-inset ring-primary/50' : '',
  ]
}

const keyLabel = computed(() => (props.name === '' ? '""' : props.name))

// Root-only size guard; serialize once and reuse for the <pre> fallback.
const serialized = computed(() => {
  if (props.depth !== 0) return null
  try {
    return JSON.stringify(props.data) ?? null
  } catch {
    return null // circular or bigint: not JSON, so the tree draws it
  }
})
const oversize = computed(
  () => serialized.value !== null && serialized.value.length > OVERSIZE_LIMIT_BYTES,
)
const sizeLabel = computed(() => (serialized.value?.length ?? 0).toLocaleString('en-US'))
const prettyFallback = computed(() => {
  try {
    return JSON.stringify(props.data, null, 2)
  } catch {
    return String(props.data)
  }
})

const leafClass = computed(() => {
  if (circularTo.value !== null) return 'italic text-content-muted'
  const v = props.data
  if (typeof v === 'string') return 'text-leaf-600 dark:text-leaf-300'
  if (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return 'text-signal-info'
  return 'italic text-content-subtle' // undefined and everything that is not JSON
})
const leafText = computed(() => {
  if (circularTo.value !== null) return `[circular → ${circularTo.value || 'root'}]`
  const v = props.data
  switch (typeof v) {
    case 'string': return JSON.stringify(v)
    case 'bigint': return `${v}n`
    case 'undefined': return 'undefined'
    case 'function': return `ƒ ${v.name || 'anonymous'}()`
    case 'symbol': return v.toString()
    case 'object': {
      if (v === null) return 'null'
      if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : `Date ${v.toISOString()}`
      if (v instanceof Map) return `Map(${v.size})`
      if (v instanceof Set) return `Set(${v.size})`
      try { return String(v) } catch { return Object.prototype.toString.call(v) }
    }
    default: return String(v)
  }
})
</script>

<template>
  <div v-if="oversize" class="flex flex-col gap-1">
    <p class="m-0 text-11 text-content-subtle">
      {{ sizeLabel }} characters of JSON, too large to draw as a tree: shown as text.
    </p>
    <pre class="m-0 overflow-x-auto rounded-8 bg-surface-sunken p-3 font-mono text-12 leading-5 text-content-muted">{{ prettyFallback }}</pre>
  </div>

  <div v-else class="font-mono text-12">
    <!-- Container: object or array -->
    <template v-if="isContainer">
      <div class="flex w-full min-w-0 items-center gap-1 rounded-4 px-1" :class="rowClass(path)">
        <div
          class="inline-flex min-w-0 max-w-full items-center gap-1 rounded-4"
          :class="isEmpty ? '' : 'cursor-pointer hover:bg-surface-sunken'"
          @click="toggle"
        >
          <button
            v-if="!isEmpty"
            type="button"
            class="inline-flex h-4 w-3 shrink-0 items-center justify-center text-content-subtle"
            :aria-expanded="open"
            :aria-label="`${open ? 'Collapse' : 'Expand'} ${name ?? 'root'}`"
          >
            <UxIcon id="down-arrow" class="w-3 transition-transform" :class="open ? '' : '-rotate-90'" />
          </button>
          <template v-if="name !== null">
            <button
              v-if="canSelect"
              type="button"
              class="min-w-0 break-all text-left text-content decoration-dotted underline-offset-2 hover:underline"
              @click.stop="select(path)"
            >{{ keyLabel }}</button>
            <span v-else class="min-w-0 break-all text-content">{{ keyLabel }}</span>
            <span class="-ml-1 text-content-subtle">:</span>
          </template>
          <span v-if="isEmpty" class="text-content-subtle">{{ isArray ? '[]' : '{}' }}</span>
          <template v-else>
            <span class="text-content-subtle">{{ isArray ? '[' : '{' }}</span>
            <span v-if="!open" class="rounded-4 bg-surface-sunken px-1 text-11 text-content-subtle">{{ childBadge }}</span>
            <span v-if="!open" class="text-content-subtle">{{ isArray ? ']' : '}' }}</span>
          </template>
        </div>
        <span v-if="markFor(path)?.note" class="min-w-0 pl-1 font-sans text-11 text-content-subtle">{{ markFor(path)?.note }}</span>
      </div>

      <template v-if="open && !isEmpty">
        <div class="ml-2.5 border-l border-stroke pl-2">
          <UxJsonTree
            v-for="[key, value] in entries"
            :key="key"
            :data="value"
            :name="key"
            :depth="depth + 1"
            :expanded-depth="expandedDepth"
            :path="childPath(key)"
            :marks="marks"
            :missing="missing"
            :selected="selected"
            v-on="childListeners"
          />
          <div
            v-for="row in missingHere"
            :key="`missing:${row.path}`"
            class="flex w-full min-w-0 items-baseline gap-1 rounded-r-4 border-l border-dashed border-stroke-strong px-1"
            :class="rowClass(row.path)"
          >
            <button
              v-if="selectable"
              type="button"
              class="shrink-0 break-all text-left text-content-muted decoration-dotted underline-offset-2 hover:underline"
              @click="select(row.path)"
            >{{ row.key }}</button>
            <span v-else class="shrink-0 break-all text-content-muted">{{ row.key }}</span>
            <span class="-ml-1 text-content-subtle">:</span>
            <span class="min-w-0 italic text-content-muted">— not in the record</span>
            <span v-if="markFor(row.path)?.note" class="min-w-0 pl-1 font-sans text-11 text-content-subtle">{{ markFor(row.path)?.note }}</span>
          </div>
        </div>
        <div class="px-1 text-content-subtle">{{ isArray ? ']' : '}' }}</div>
      </template>
    </template>

    <!-- Leaf: a JSON value, or something that is not JSON -->
    <template v-else>
      <div class="flex w-full min-w-0 items-baseline gap-1 rounded-4 px-1" :class="rowClass(path)">
        <template v-if="name !== null">
          <button
            v-if="canSelect"
            type="button"
            class="shrink-0 text-left text-content decoration-dotted underline-offset-2 hover:underline"
            @click="select(path)"
          >{{ keyLabel }}</button>
          <span v-else class="shrink-0 text-content">{{ keyLabel }}</span>
          <span class="-ml-1 text-content-subtle">:</span>
        </template>
        <span class="min-w-0 break-all" :class="leafClass">{{ leafText }}</span>
        <span v-if="markFor(path)?.note" class="min-w-0 pl-1 font-sans text-11 text-content-subtle">{{ markFor(path)?.note }}</span>
      </div>
      <!-- A leaf root cannot hold the missing paths: they follow it, whole. -->
      <div
        v-for="row in missingHere"
        :key="`missing:${row.path}`"
        class="flex w-full min-w-0 items-baseline gap-1 rounded-r-4 border-l border-dashed border-stroke-strong px-1"
        :class="rowClass(row.path)"
      >
        <button
          v-if="selectable"
          type="button"
          class="shrink-0 break-all text-left text-content-muted decoration-dotted underline-offset-2 hover:underline"
          @click="select(row.path)"
        >{{ row.key }}</button>
        <span v-else class="shrink-0 break-all text-content-muted">{{ row.key }}</span>
        <span class="-ml-1 text-content-subtle">:</span>
        <span class="min-w-0 italic text-content-muted">— not in the record</span>
        <span v-if="markFor(row.path)?.note" class="min-w-0 pl-1 font-sans text-11 text-content-subtle">{{ markFor(row.path)?.note }}</span>
      </div>
    </template>
  </div>
</template>
