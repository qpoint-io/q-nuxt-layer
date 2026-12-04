<!-- RuleValueInput (c165 Phase 1): one input that follows the field's type, so nobody chooses "string"
     (analysis §2, Literals). Text, with the field's known values and samples offered; a number; true or false;
     a list for `in` (values as chips, a paste splits on commas and lines); a pattern for `matches`, with its
     i m s flags and a quick test against the field's samples; or another field. The value in and out is
     the rule's own literal text (`"payroll.csv"`, `[5432, 6379]`, `/\.env$/i`, `src.port`), so the row
     re-assembles its condition without guessing, and a literal it didn't write keeps its spelling. -->
<template>
  <span class="inline-flex flex-wrap items-center gap-1" :data-value-mode="mode">
    <!-- a list: one chip per value -->
    <template v-if="mode === 'list'">
      <span class="inline-flex flex-wrap items-center gap-1 rounded-full border-1 border-content bg-surface px-2 py-0.5">
        <span v-for="(item, i) in items" :key="i" class="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 text-12 font-semi">
          <span class="font-mono">{{ item.value }}</span>
          <button type="button" class="text-content-subtle hover:text-content" :aria-label="`Remove ${item.value}`" @click="removeAt(i)"><UxIcon id="x" class="w-2.5" /></button>
        </span>
        <input
          v-model="draft"
          type="text"
          class="min-w-0 border-0 bg-transparent p-0 text-13 font-semi focus:ring-0"
          :size="Math.max(4, draft.length + 1)"
          :placeholder="items.length ? 'add' : 'values'"
          @keydown="onListKey"
          @blur="addDraft"
          @paste="onPaste"
        >
      </span>
    </template>

    <!-- a pattern: its body and its flags -->
    <template v-else-if="mode === 'pattern'">
      <span class="inline-flex items-center rounded-full border-1 border-content bg-surface pl-2.5 pr-1 py-0.5 font-mono text-13">
        <span class="text-content-subtle">/</span>
        <input v-model="body" type="text" class="min-w-0 border-0 bg-transparent p-0 font-mono text-13 font-semi focus:ring-0" :size="Math.max(4, body.length + 1)" placeholder="pattern" @change="emitPattern">
        <span class="text-content-subtle">/</span>
        <button v-for="f in FLAGS" :key="f.flag" type="button" class="ml-0.5 rounded-4 px-1 text-12" :class="flags.includes(f.flag) ? 'bg-primary/15 text-primary font-semi' : 'text-content-subtle hover:text-content'" :title="f.means" @click="toggleFlag(f.flag)">{{ f.flag }}</button>
      </span>
      <span v-if="patternTest" class="text-11" :class="patternTest.bad ? 'text-rose-600 dark:text-rose-400' : 'text-content-subtle'">{{ patternTest.text }}</span>
    </template>

    <!-- true or false -->
    <SentenceSelect v-else-if="mode === 'flag'" :model-value="modelValue" @update:model-value="(v: string | number) => emit('update:modelValue', String(v))">
      <option value="true">true</option>
      <option value="false">false</option>
    </SentenceSelect>

    <!-- another field -->
    <RuleFieldPicker v-else-if="mode === 'field'" :model-value="modelValue" :context="context" :kind="kind" @update:model-value="(v: string) => emit('update:modelValue', v)" />

    <!-- a number, or text with the field's known values -->
    <UxCombobox
      v-else
      :model-value="plain"
      :options="suggestions"
      :placeholder="mode === 'number' ? 'number' : 'value'"
      :invalid="mode === 'number' && !!plain && !/^-?\d+(\.\d+)?$/.test(plain)"
      inline
      size="sm"
      @update:model-value="setPlain"
    />

    <button
      v-if="canBeField"
      type="button"
      class="rounded-4 px-1 text-11 text-content-subtle opacity-0 transition-opacity hover:text-content group-hover/row:opacity-100 focus:opacity-100"
      :title="mode === 'field' ? 'Compare with a value' : 'Compare with another field'"
      @click="toggleField"
    >{{ mode === 'field' ? '⇄ a value' : '⇄ a field' }}</button>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AstNode } from '$layer/utils/rulekit/engine'
import type { FieldType, RuleContext, RuleField } from '$layer/utils/rulekit/context'
import { listItems, literalFor, literalValue, operatorFor } from '$layer/utils/rulekit/operators'

const props = withDefaults(defineProps<{
  /** the value as the rule writes it */
  modelValue: string
  /** the field's type, which picks the input */
  type?: FieldType
  /** the condition's operator (any spelling) */
  op?: string
  /** the value's node, when the rule parsed: list items are read from it */
  node?: AstNode
  /** the field being compared: its values and samples are offered */
  field?: RuleField
  context?: RuleContext
  kind?: string
}>(), { op: '==' })

const emit = defineEmits<{ 'update:modelValue': [literal: string] }>()

const opDef = computed(() => operatorFor(props.op))
const isPath = (t: string) => /^[A-Za-z_][\w]*(\.[A-Za-z_]\w*|\[[^\]]+\])*$/.test(t.trim()) && !/^(true|false)$/.test(t.trim())
const mode = computed<'list' | 'pattern' | 'flag' | 'field' | 'number' | 'text'>(() => {
  const v = props.modelValue.trim()
  if (opDef.value?.list && (v.startsWith('[') || !v || props.type !== 'ip')) return 'list'
  if (opDef.value?.op === 'matches' || opDef.value?.op === 'not matches') return 'pattern'
  if (v && isPath(v)) return 'field'
  if (props.type === 'flag') return 'flag'
  if (props.type === 'number') return 'number'
  return 'text'
})
const type = computed<FieldType | 'any'>(() => props.type ?? 'any')

// ── list ──
type Item = { value: string; raw?: string }
const items = computed<Item[]>(() => {
  if (props.node?.kind === 'array') return (props.node.children ?? []).map((c) => ({ value: literalValue(c) ?? c.text, raw: c.raw ?? c.text }))
  const v = props.modelValue.trim()
  const unquote = (t: string) => (/^"(?:[^"\\]|\\.)*"$/.test(t) ? JSON.parse(t) as string : t)
  if (!v.startsWith('[')) return v ? [{ value: unquote(v), raw: v }] : []
  return listItems(v).map((raw) => ({ value: unquote(raw), raw }))
})
const draft = ref('')
const emitList = (list: Item[]) => emit('update:modelValue', `[${list.map((i) => i.raw ?? literalFor(i.value, type.value === 'any' ? 'text' : type.value)).join(', ')}]`)
const removeAt = (i: number) => emitList(items.value.filter((_, j) => j !== i))
function addDraft() {
  const parts = draft.value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
  draft.value = ''
  if (parts.length) emitList([...items.value, ...parts.map((value) => ({ value }))])
}
function onListKey(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addDraft() }
  else if (e.key === 'Backspace' && !draft.value && items.value.length) removeAt(items.value.length - 1)
}
function onPaste(e: ClipboardEvent) {
  const text = e.clipboardData?.getData('text') ?? ''
  if (/[,\n]/.test(text)) { e.preventDefault(); draft.value += text; addDraft() }
}

// ── pattern ──
const FLAGS = [
  { flag: 'i', means: 'ignore case' },
  { flag: 'm', means: '^ and $ match at each line' },
  { flag: 's', means: '. matches a newline too' },
]
const parsedPattern = computed(() => {
  const m = /^\/((?:[^/\\]|\\.)*)\/([a-z]*)$/.exec(props.modelValue.trim())
  if (m) return { body: m[1]!, flags: m[2]! }
  const v = literalValue(props.node) ?? props.modelValue.replace(/^"|"$/g, '')
  return { body: v.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), flags: '' }
})
const body = ref(parsedPattern.value.body)
const flags = ref(parsedPattern.value.flags)
watch(parsedPattern, (p) => { body.value = p.body; flags.value = p.flags })
const emitPattern = () => emit('update:modelValue', `/${body.value.replace(/(?<!\\)\//g, '\\/')}/${flags.value}`)
function toggleFlag(f: string) {
  flags.value = flags.value.includes(f) ? flags.value.replace(f, '') : [...flags.value, f].sort().join('')
  emitPattern()
}
// a quick test in the browser against the field's samples; rulekit's engine has the last word
const patternTest = computed(() => {
  const samples = (props.field?.samples ?? []).map(String)
  if (!body.value) return undefined
  let re: RegExp
  try { re = new RegExp(body.value, flags.value.replace(/[^ims]/g, '')) } catch { return { bad: true, text: 'not a pattern yet' } }
  if (!samples.length) return undefined
  const hits = samples.filter((s) => re.test(s))
  return { bad: false, text: hits.length ? `matches ${hits.slice(0, 3).join(', ')}${hits.length > 3 ? '…' : ''}` : `matches none of ${samples.slice(0, 3).join(', ')}` }
})

// ── text, number ──
const plain = computed(() => literalValue(props.node) ?? (/^"(?:[^"\\]|\\.)*"$/.test(props.modelValue) ? JSON.parse(props.modelValue) : props.modelValue))
const suggestions = computed(() => {
  const seen = new Set<string>()
  return [...(props.field?.values ?? []), ...(props.field?.samples ?? []).map(String)]
    .filter((v) => !seen.has(v) && seen.add(v))
    .map((v) => ({ value: v, detail: props.field?.values?.includes(v) ? '' : 'seen' }))
})
// a value that was written keeps its literal; a new one is written for the field's type
const setPlain = (v: string) => emit('update:modelValue', v === plain.value ? props.modelValue : literalFor(v, type.value === 'any' ? 'text' : type.value))

// ── another field ──
const canBeField = computed(() => !!props.context && mode.value !== 'list' && mode.value !== 'pattern')
function toggleField() {
  if (mode.value === 'field') emit('update:modelValue', literalFor('', type.value === 'any' ? 'text' : type.value))
  else emit('update:modelValue', props.context?.fields.find((f) => f.type === props.type)?.path ?? props.context?.fields[0]?.path ?? 'field')
}
</script>
