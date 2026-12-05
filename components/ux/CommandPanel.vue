<!-- UxCommandPanel (design c177): the command palette's input and list, in place. UxCommandPalette puts it in a
     modal over the page; on its own it shows the list inline (the docs, a launcher on a page). -->
<template>
  <div class="flex flex-col">
    <div class="flex items-center gap-3 border-b border-stroke px-4">
      <IconSearch class="size-3.5 shrink-0 text-content-subtle" />
      <input
        ref="inputEl"
        type="text"
        role="combobox"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        aria-autocomplete="list"
        aria-expanded="true"
        :aria-controls="listId"
        :aria-activedescendant="active >= 0 && rows.length ? optionId(active) : undefined"
        :aria-label="label"
        :value="query"
        :placeholder="placeholder"
        class="h-12 w-full !border-0 !bg-transparent p-0 text-15 text-content placeholder:text-content-subtle focus:outline-none focus:ring-0"
        @input="onInput"
        @keydown="onKeydown"
      >
    </div>

    <div
      v-show="rows.length"
      :id="listId"
      ref="listEl"
      role="listbox"
      :aria-label="label"
      class="max-h-80 overflow-y-auto py-2"
      @mousedown.prevent
    >
      <div
        v-for="sec in sections"
        :key="sec.key"
        :role="sec.heading ? 'group' : undefined"
        :aria-labelledby="sec.heading ? `${listId}-${sec.key}` : undefined"
      >
        <div
          v-if="sec.heading"
          :id="`${listId}-${sec.key}`"
          role="presentation"
          class="px-4 pt-2 pb-1 text-11 font-semi uppercase tracking-wide text-content-subtle"
        >
          {{ sec.heading }}
        </div>
        <div
          v-for="row in sec.rows"
          :id="optionId(row.index)"
          :key="row.command.text"
          role="option"
          :aria-selected="row.index === active ? 'true' : 'false'"
          class="mx-2 flex cursor-pointer select-none items-center gap-3 rounded-6 px-2 py-1.5 text-14 text-content"
          :class="row.index === active ? 'bg-primary/10' : ''"
          @mousemove="hover(row.index)"
          @click="run(row.command)"
        >
          <slot
            name="command"
            :command="row.command"
            :active="row.index === active"
            :parts="row.parts"
            :recent="row.recent"
          >
            <span class="min-w-0 flex-auto truncate"><template v-for="(p, i) in row.parts" :key="i"><span v-if="p.match" class="font-bold">{{ p.text }}</span><template v-else>{{ p.text }}</template></template></span>
            <span v-if="row.recent && !sec.heading" class="shrink-0 text-12 text-content-subtle">recent</span>
            <span v-if="row.command.shortcut" class="flex shrink-0 gap-1">
              <span class="sr-only">, {{ spoken(row.command.shortcut) }}</span>
              <kbd
                v-for="(k, i) in keysOf(row.command.shortcut)"
                :key="i"
                aria-hidden="true"
                class="min-w-5 rounded-4 border border-stroke bg-surface-sunken px-1 text-center font-sans text-11 text-content-muted"
              >{{ k }}</kbd>
            </span>
          </slot>
        </div>
      </div>
    </div>

    <div v-if="!rows.length" class="px-4 py-8 text-center text-14 text-content-subtle">
      <slot name="empty" :query="query" :none="!commands.length">
        {{ commands.length ? 'No matching commands' : 'No commands on this page' }}
      </slot>
    </div>

    <div role="status" aria-live="polite" class="sr-only">{{ status }}</div>

    <slot name="footer" />
  </div>
</template>

<script setup lang="ts">
// UxCommandPanel: the input and the filtered list of a command palette (design c177).
//
// The box filters as you type (matchCommand: a run at a word start, a run
// anywhere, every word, then letters in order; matched letters bold). With the
// box empty, the `recent` commands come first under "Recent", the rest under
// "Commands". ↑ ↓ and Ctrl+N / Ctrl+P move the highlight and wrap; Enter runs
// it; a click runs a row. Focus stays in the input (aria-activedescendant, the
// APG combobox pattern). Esc is left to the host: the palette closes on it.
//
// The input's `!border-0 !bg-transparent`: shared.css styles every
// input[type="text"] (border, surface), and its selector outranks a utility.
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue'

interface Row {
  command: { text: string, shortcut?: string }
  index: number
  recent: boolean
  parts: { text: string, match: boolean }[]
}

const props = withDefaults(defineProps<{
  /** The commands, `{ text, shortcut? }`, in the order to show them. */
  commands?: { text: string, shortcut?: string }[]
  /** Texts of commands run recently, most recent first: they lead the list while the box is empty. */
  recent?: string[]
  placeholder?: string
  /** For screen readers: the input's and the list's name. */
  label?: string
  /** Focus the input on mount. */
  autofocus?: boolean
}>(), {
  commands: () => [],
  recent: () => [],
  placeholder: 'Type a command',
  label: 'Commands',
  autofocus: false,
})

const query = defineModel<string>('query', { default: '' })

const emit = defineEmits<{
  /** A command was run (Enter, or a click): its text. */
  commandTriggered: [text: string]
}>()

const uid = useId()
const listId = `ux-command-list-${uid}`
const optionId = (i: number) => `${listId}-o${i}`

const inputEl = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
const active = ref(0)

// ⌘ or Ctrl: decided in the browser; a server render draws the Mac keys
const mac = ref(true)
onMounted(() => {
  mac.value = isMacPlatform()
  if (props.autofocus) nextTick(() => inputEl.value?.focus())
})

const split = (text: string, ranges: [number, number][]) => {
  const parts: Row['parts'] = []
  let at = 0
  for (const [s, e] of ranges) {
    if (s > at) parts.push({ text: text.slice(at, s), match: false })
    parts.push({ text: text.slice(s, e), match: true })
    at = e
  }
  if (at < text.length) parts.push({ text: text.slice(at), match: false })
  return parts
}

const rows = computed<Row[]>(() => {
  const q = query.value.trim()
  const recentRank = new Map(props.recent.map((t, i) => [t, i]))
  if (!q) {
    const byText = new Map(props.commands.map((c) => [c.text, c]))
    const lead = props.recent.map((t) => byText.get(t)).filter((c): c is NonNullable<typeof c> => !!c)
    const leadSet = new Set(lead.map((c) => c.text))
    const rest = props.commands.filter((c) => !leadSet.has(c.text))
    return [...lead.map((c) => ({ c, recent: true })), ...rest.map((c) => ({ c, recent: false }))]
      .map(({ c, recent }, index) => ({ command: c, index, recent, parts: [{ text: c.text, match: false }] }))
  }
  return props.commands
    .map((c, order) => ({ c, order, m: matchCommand(q, c.text) }))
    .filter((x) => x.m)
    .sort((a, b) => b.m!.score - a.m!.score || (recentRank.get(a.c.text) ?? 1e9) - (recentRank.get(b.c.text) ?? 1e9) || a.order - b.order)
    .map((x, index) => ({ command: x.c, index, recent: false, parts: split(x.c.text, x.m!.ranges) }))
})

// headings only when the empty box shows recent commands and others
const sections = computed(() => {
  const lead = rows.value.filter((r) => r.recent)
  const rest = rows.value.filter((r) => !r.recent)
  if (!lead.length || !rest.length) return [{ key: 'all', heading: '', rows: rows.value }]
  return [
    { key: 'recent', heading: 'Recent', rows: lead },
    { key: 'commands', heading: 'Commands', rows: rest },
  ]
})

const status = computed(() => {
  const n = rows.value.length
  if (!props.commands.length) return 'No commands on this page'
  if (!n) return 'No matching commands'
  return query.value.trim() ? `${n} matching ${n === 1 ? 'command' : 'commands'}` : `${n} ${n === 1 ? 'command' : 'commands'}`
})

watch(query, () => { active.value = 0 })
watch(() => rows.value.length, (n) => { if (active.value >= n) active.value = Math.max(0, n - 1) })
watch(active, async (i) => {
  await nextTick()
  if (typeof document === 'undefined') return
  document.getElementById(optionId(i))?.scrollIntoView({ block: 'nearest' })
})

function onInput(e: Event) {
  query.value = (e.target as HTMLInputElement).value
}

function move(by: number) {
  const n = rows.value.length
  if (!n) return
  active.value = (active.value + by + n) % n
}

function run(c: { text: string }) {
  emit('commandTriggered', c.text)
}

function hover(i: number) {
  if (active.value !== i) active.value = i
}

function onKeydown(e: KeyboardEvent) {
  if (e.isComposing) return
  const ctrlOnly = e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey
  if (e.key === 'ArrowDown' || (ctrlOnly && e.code === 'KeyN')) { e.preventDefault(); move(1) }
  else if (e.key === 'ArrowUp' || (ctrlOnly && e.code === 'KeyP')) { e.preventDefault(); move(-1) }
  else if (e.key === 'Enter') {
    e.preventDefault()
    const row = rows.value[active.value]
    if (row) run(row.command)
  }
  else if (e.key === 'Tab') e.preventDefault()
}

const keysOf = (shortcut: string) => formatShortcut(shortcut, mac.value)

const SPOKEN: Record<string, string> = { '⌘': 'Command', '⇧': 'Shift', '⌥': 'Option', '⌃': 'Control', '↵': 'Return', '↑': 'Up', '↓': 'Down', '←': 'Left', '→': 'Right', '⌫': 'Delete', '⇥': 'Tab' }
const spoken = (shortcut: string) => `shortcut ${keysOf(shortcut).map((k) => SPOKEN[k] ?? k).join(' ')}`

defineExpose({
  focus: () => inputEl.value?.focus(),
})
</script>
