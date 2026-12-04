<!-- UxCodeEditor: a Vue port of Kamal's code editor in rulekit's playground,
     ../rulekit/demo/src/components/code-editor.tsx (branch v2, commit e463bae).
     Lab-local for design c165 (Rule Kit UI); it moves to the layer as
     components/ux/CodeEditor.vue, so it keeps the layer's authoring rules. -->
<template>
  <div class="ux-code-editor overflow-x-hidden overflow-y-auto rounded-8 border border-stroke bg-surface-sunken focus-within:ring-2 focus-within:ring-primary/30">
    <div class="relative min-h-full">
      <!-- Gutter: one row per logical line, wrapped as the textarea wraps, so a
           number sits on its line's first visual row. Text stays transparent. -->
      <div
        v-if="lineNumbers"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 select-none text-transparent"
        :class="textClass"
      ><div v-for="(line, i) in lines" :key="i" class="relative"><span class="absolute -left-10 w-6 text-right text-11 leading-6 tabular-nums" :class="i === errorLine ? 'font-semi text-rose-600 dark:text-rose-400' : 'text-content-subtle'">{{ i + 1 }}</span>{{ line || ' ' }}</div></div>
      <div v-if="lineNumbers" aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 w-9 border-r border-stroke" />

      <!-- Marks: one transparent copy of the text per range, drawn under the paint -->
      <div
        v-for="(mark, i) in markRanges"
        :key="`${i}:${mark.start}`"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 text-transparent"
        :class="textClass"
      >{{ modelValue.slice(0, mark.start) }}<span class="rounded-3 box-decoration-clone" :class="mark.className">{{ modelValue.slice(mark.start, mark.end) }}</span></div>

      <!-- Error: the whole offending word underlined; a lone character reads as a tick -->
      <div
        v-if="errorOffset !== undefined"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 text-transparent"
        :class="textClass"
      >{{ modelValue.slice(0, errorOffset) }}<span class="ux-code-editor-error underline decoration-wavy decoration-rose-600 dark:decoration-rose-400">{{ errorWord }}</span></div>

      <!-- Paint: the consumer's segments. In flow, so it sets the height the
           textarea fills; the trailing "\n " keeps a spare row, so a trailing
           newline's empty line is tall enough for the caret and the textarea
           never has to scroll itself. -->
      <div
        aria-hidden="true"
        class="pointer-events-none relative text-content"
        :class="textClass"
        :style="{ minHeight: `calc(${minRows} * 1.5rem + 2rem)` }"
      ><span v-for="(piece, i) in pieces" :key="i" :class="piece.className">{{ piece.text }}</span>{{ '\n ' }}</div>

      <textarea
        ref="textarea"
        :value="modelValue"
        :aria-label="label"
        :placeholder="placeholder"
        :readonly="readonly"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
        :aria-autocomplete="completes ? 'list' : undefined"
        :aria-expanded="completes ? !!open : undefined"
        :aria-controls="open ? listId : undefined"
        :aria-activedescendant="open ? `${listId}-${open.index}` : undefined"
        class="absolute inset-0 h-full w-full resize-none overflow-hidden rounded-none border-0 bg-transparent text-transparent caret-content shadow-none outline-none focus:outline-none focus:ring-0 placeholder:text-content-subtle selection:bg-primary/30 selection:text-transparent"
        :class="textClass"
        @input="onInput"
        @keydown="onKeydown"
        @select="reportCaret"
        @keyup="reportCaret"
        @mouseup="reportCaret"
        @focus="onFocus"
        @blur="onBlur"
      />

      <!-- Mirror for measuring: where an offset lands (the completion's start,
           or a selection to reveal). Invisible, but laid out like the rest. -->
      <div
        v-if="anchorAt !== undefined"
        aria-hidden="true"
        class="pointer-events-none invisible absolute inset-0"
        :class="textClass"
      >{{ modelValue.slice(0, anchorAt) }}<span ref="anchor" class="scroll-my-6" /></div>
    </div>

    <!-- Completions: fixed in a teleport, so no scroll box or card clips them -->
    <Teleport v-if="open" to="body">
      <ul
        :id="listId"
        ref="list"
        role="listbox"
        :aria-label="`${label} completions`"
        class="fixed z-50 max-h-64 min-w-48 max-w-80 overflow-y-auto rounded-8 border border-stroke bg-surface p-1 text-13 text-content shadow-lg"
        :style="{ left: `${at.left}px`, top: `${at.top}px` }"
        @mousedown.prevent
      >
        <li
          v-for="(item, i) in open.items"
          :id="`${listId}-${i}`"
          :key="`${item.kind}:${item.label}`"
          role="option"
          :aria-selected="i === open.index"
          class="flex cursor-default items-baseline gap-3 rounded-4 px-2 py-0.5"
          :class="i === open.index ? 'bg-primary/10' : ''"
          @mousedown.prevent="accept(i)"
          @mouseenter="open.index = i"
        >
          <span class="truncate font-mono">{{ item.label }}</span>
          <span v-if="item.detail" class="ml-auto truncate font-sans text-12 text-content-subtle">{{ item.detail }}</span>
          <span class="shrink-0 font-sans text-11 text-content-subtle" :class="item.detail ? '' : 'ml-auto'">{{ item.kind }}</span>
        </li>
      </ul>
    </Teleport>
  </div>
</template>

<script lang="ts">
/** A styled UTF-16 range of the text. Segments: sorted, non-overlapping; marks: any. */
export interface CodeEditorRange {
  start: number
  end: number
  className: string
}

export type CodeEditorCompletionKind = 'field' | 'operator' | 'keyword' | 'value'

export interface CodeEditorCompletionItem {
  label: string
  detail?: string
  kind: CodeEditorCompletionKind
}

/** Suggestions for a caret: `from` is where the replaced word starts. */
export interface CodeEditorCompletion {
  from: number
  items: CodeEditorCompletionItem[]
}
</script>

<script setup lang="ts">
// UxCodeEditor: a textarea laid exactly over a highlighted copy of its text.
// It soft-wraps; the outer box scrolls and the textarea grows with its
// content (it fills a container whose height the painted copy sets), so no
// layer needs scroll syncing. The textarea's text is transparent and its
// caret visible; every layer shares textClass and the scoped
// .ux-code-editor-text, which hold every metric that affects wrapping.
//
// Language-agnostic: the consumer paints (segments), marks (marks, e.g. the
// selected node), points at an error (errorAt) and suggests (complete).
// Classes the consumer passes must not change metrics: colour, background,
// italic are fine; size, padding, letter-spacing are not.
//
// Changes from Kamal's: Vue emits instead of callbacks; minRows, readonly,
// placeholder and lineNumbers props; setSelection/focus exposed; edits we
// make (completion, Tab indent) go through execCommand('insertText') so the
// browser's undo stack survives (setting the value would clear it), with a
// value-replace fallback; Escape then Tab leaves the editor (Tab alone
// indents); the list scrolls and follows the hover; an empty result keeps it
// closed; the menu re-measures on any scroll or resize, not only the box's.
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

type Open = CodeEditorCompletion & { caret: number, index: number }

const props = withDefaults(defineProps<{
  modelValue: string
  /** aria-label of the textarea. */
  label: string
  segments: CodeEditorRange[]
  marks?: CodeEditorRange[]
  /** UTF-16 offset of a syntax error: underlined, and its line number turns red. */
  errorAt?: number
  /** Suggestions for the caret; typing opens them, Ctrl+Space forces them. */
  complete?: (value: string, caret: number) => CodeEditorCompletion | undefined
  placeholder?: string
  minRows?: number
  readonly?: boolean
  lineNumbers?: boolean
}>(), {
  marks: () => [],
  errorAt: undefined,
  complete: undefined,
  placeholder: undefined,
  minRows: 3,
  readonly: false,
  lineNumbers: true,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  caret: [start: number, end: number]
  accept: [item: CodeEditorCompletionItem]
}>()

const textarea = ref<HTMLTextAreaElement>()
const anchor = ref<HTMLSpanElement>()
const list = ref<HTMLUListElement>()
const open = ref<Open>()
const at = ref({ left: 0, top: 0 })
const revealAt = ref<number>()
const listId = `ux-code-editor-${useId()}`

// Every text layer, textarea included. Padding leaves room for the gutter.
const textClass = computed(() => [
  'ux-code-editor-text m-0 py-4 pr-4 font-mono text-13 leading-6 whitespace-pre-wrap',
  props.lineNumbers ? 'pl-12' : 'pl-4',
])

const completes = computed(() => !!props.complete && !props.readonly)
const lines = computed(() => props.modelValue.split('\n'))

const pieces = computed(() => {
  const value = props.modelValue
  const out: { text: string, className?: string }[] = []
  let pos = 0
  for (const seg of props.segments) {
    const start = Math.max(seg.start, 0)
    const end = Math.min(seg.end, value.length)
    if (start < pos || end <= start) continue
    if (start > pos) out.push({ text: value.slice(pos, start) })
    out.push({ text: value.slice(start, end), className: seg.className })
    pos = end
  }
  if (pos < value.length) out.push({ text: value.slice(pos) })
  return out
})

const markRanges = computed(() => {
  const n = props.modelValue.length
  return props.marks
    .map(m => ({ start: Math.max(0, Math.min(m.start, n)), end: Math.max(0, Math.min(m.end, n)), className: m.className }))
    .filter(m => m.end > m.start)
})

const errorOffset = computed(() =>
  props.errorAt === undefined ? undefined : Math.max(0, Math.min(props.errorAt, props.modelValue.length)))

const errorLine = computed(() => {
  if (errorOffset.value === undefined) return -1
  let line = 0
  const value = props.modelValue
  for (let i = 0; i < errorOffset.value; i++) if (value.charCodeAt(i) === 10) line++
  return line
})

const errorWord = computed(() => {
  if (errorOffset.value === undefined) return ''
  return /^\S+/.exec(props.modelValue.slice(errorOffset.value))?.[0] ?? '  '
})

// The mirror measures the completion's start while the menu is open, else a
// selection being revealed.
const anchorAt = computed(() => open.value ? open.value.from : revealAt.value)

// ── Caret ─────────────────────────────────────────────────────────────────

let last: [number, number] = [-1, -1]
function reportCaret() {
  const el = textarea.value
  if (!el) return
  const { selectionStart: start, selectionEnd: end } = el
  if (start === last[0] && end === last[1]) return
  last = [start, end]
  emit('caret', start, end)
}

// selectionchange covers held arrow keys and mouse drags; select, keyup and
// mouseup cover browsers that don't report a textarea's selection there.
function onFocus() {
  document.addEventListener('selectionchange', reportCaret)
  reportCaret()
}

function onBlur() {
  document.removeEventListener('selectionchange', reportCaret)
  open.value = undefined
}

// ── Edits ─────────────────────────────────────────────────────────────────

let quiet = false
let pendingSelection: [number, number] | undefined

// Restore the selection after an edit we made by replacing the value.
watch(() => props.modelValue, () => {
  const el = textarea.value
  if (!pendingSelection || !el) return
  el.setSelectionRange(...pendingSelection)
  pendingSelection = undefined
  reportCaret()
}, { flush: 'post' })

/** Replace [from, to) with text, then select `selection`. Undoable where the browser allows. */
function replaceRange(from: number, to: number, text: string, selection: [number, number]) {
  const el = textarea.value
  if (!el) return
  const value = el.value
  if (value.slice(from, to) !== text) {
    el.setSelectionRange(from, to)
    quiet = true
    let done = false
    try {
      // execCommand edits the focused element, so only when that's us.
      done = document.activeElement === el && document.execCommand('insertText', false, text)
    }
    catch {
      done = false
    }
    finally {
      quiet = false
    }
    if (!done) {
      pendingSelection = selection
      emit('update:modelValue', value.slice(0, from) + text + value.slice(to))
      return
    }
  }
  el.setSelectionRange(...selection)
  reportCaret()
}

function onInput(e: Event) {
  const el = e.target as HTMLTextAreaElement
  emit('update:modelValue', el.value)
  // Suggest while typing; deleting or pasting closes the menu.
  if (!quiet) {
    if ((e as InputEvent).inputType === 'insertText') suggest(el.value, el.selectionStart)
    else open.value = undefined
  }
  reportCaret()
}

// ── Completion ────────────────────────────────────────────────────────────

function suggest(value: string, caret: number) {
  const found = completes.value ? props.complete?.(value, caret) : undefined
  open.value = found && found.items.length
    ? { from: found.from, items: found.items, caret, index: 0 }
    : undefined
}

function accept(index: number) {
  const o = open.value
  const el = textarea.value
  const item = o?.items[index]
  if (!o || !el || !item) return
  const insert = `${item.label} `
  const caret = o.from + insert.length
  // Swallow one space after the caret, so the inserted one doesn't double it.
  const to = el.value[o.caret] === ' ' ? o.caret + 1 : o.caret
  open.value = undefined
  replaceRange(o.from, to, insert, [caret, caret])
  emit('accept', item)
}

// Place the menu under the line of the word it completes, from the mirror.
function place() {
  if (!open.value || !anchor.value) return
  const r = anchor.value.getBoundingClientRect()
  at.value = { left: r.left, top: r.top + 22 }
}

function onViewportChange() {
  place()
}

watch(open, () => place(), { flush: 'post' })

watch(() => !!open.value, (isOpen) => {
  if (isOpen) {
    window.addEventListener('scroll', onViewportChange, true)
    window.addEventListener('resize', onViewportChange)
  }
  else {
    window.removeEventListener('scroll', onViewportChange, true)
    window.removeEventListener('resize', onViewportChange)
  }
})

// Keep the active row in view when the list scrolls.
watch(() => open.value?.index, (index) => {
  const ul = list.value
  const li = index === undefined ? undefined : ul?.children[index] as HTMLElement | undefined
  if (!ul || !li) return
  if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop - 4
  else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 4
}, { flush: 'post' })

onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', reportCaret)
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
})

// ── Keys ──────────────────────────────────────────────────────────────────

// Tab indents and Shift+Tab dedents by one level (two spaces). A caret or
// single-line selection gets spaces inserted; a multi-line selection, or any
// Shift+Tab, shifts every touched line.
function indent(el: HTMLTextAreaElement, out: boolean) {
  const value = el.value
  const { selectionStart: start, selectionEnd: end } = el
  if (!out && !value.slice(start, end).includes('\n')) {
    replaceRange(start, end, '  ', [start + 2, start + 2])
    return
  }
  const lineStart = start > 0 ? value.lastIndexOf('\n', start - 1) + 1 : 0
  // A selection ending at column 0 doesn't touch that line.
  const lastEnd = end > start && value[end - 1] === '\n' ? end - 1 : end
  let newStart = start
  let newEnd = end
  let pos = lineStart
  const shifted = value.slice(lineStart, lastEnd).split('\n').map((line) => {
    const cut = out ? (/^ {1,2}/.exec(line)?.[0].length ?? 0) : 0
    // Move each selection edge at or past this line's start by its change.
    const shift = (edge: number) => edge < pos ? 0 : out ? -Math.min(cut, edge - pos) : 2
    newStart += shift(start)
    newEnd += shift(end)
    pos += line.length + 1
    return out ? line.slice(cut) : `  ${line}`
  })
  replaceRange(lineStart, lastEnd, shifted.join('\n'), [newStart, newEnd])
}

// Escape (with no menu open) frees the next Tab to leave the editor.
let releaseTab = false
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta'])

function onKeydown(e: KeyboardEvent) {
  // An IME's Enter confirms its own candidate, not a completion.
  if (e.isComposing || MODIFIERS.has(e.key)) return
  const release = releaseTab
  releaseTab = false
  if (props.readonly) return
  const el = e.currentTarget as HTMLTextAreaElement
  if (completes.value && e.ctrlKey && (e.key === ' ' || e.code === 'Space')) {
    e.preventDefault()
    suggest(el.value, el.selectionStart)
    return
  }
  const o = open.value
  if (!o) {
    if (e.key === 'Escape') releaseTab = true
    else if (e.key === 'Tab' && !release && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      indent(el, e.shiftKey)
    }
    return
  }
  const n = o.items.length
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    o.index = (o.index + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
  }
  else if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault()
    accept(o.index)
  }
  else if (e.key === 'Escape') {
    // Close the menu only: a dialog around the editor stays open.
    e.preventDefault()
    e.stopImmediatePropagation()
    open.value = undefined
  }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    open.value = undefined
  }
}

// ── Exposed ───────────────────────────────────────────────────────────────

function focus() {
  textarea.value?.focus()
}

/** Select [start, end) (e.g. a node's span), focus, and scroll it into view. */
async function setSelection(start: number, end: number = start) {
  const el = textarea.value
  if (!el) return
  open.value = undefined
  el.focus({ preventScroll: true })
  el.setSelectionRange(start, end)
  reportCaret()
  revealAt.value = Math.max(0, Math.min(start, props.modelValue.length))
  await nextTick()
  anchor.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  revealAt.value = undefined
}

defineExpose({ focus, setSelection })
</script>

<style scoped>
/* Every text layer and the textarea share these, with textClass: the metrics
   that decide where a line wraps and where a glyph sits. Ligatures and kerning
   are off because the paint splits text into spans and the textarea doesn't. */
.ux-code-editor-text {
  overflow-wrap: anywhere;
  word-break: normal;
  tab-size: 2;
  -moz-tab-size: 2;
  letter-spacing: normal;
  word-spacing: normal;
  text-indent: 0;
  text-transform: none;
  font-weight: 400;
  font-style: normal;
  font-kerning: none;
  font-variant-ligatures: none;
  font-feature-settings: normal;
  font-variation-settings: normal;
  box-sizing: border-box;
}

.ux-code-editor-error {
  text-decoration-thickness: 1.5px;
  text-underline-offset: 5px;
  text-decoration-skip-ink: none;
}
</style>
