<!-- RuleEditor (c165 Phase 1): the rule as text, the whole language (analysis §5, Source). Built on UxCodeEditor
     (Kamal's editor, ported): painted from the engine's tokens while the rule parses and by the fallback lexer
     while it doesn't; completion from the host's catalog (only the fields the rule's kind carries) and, after
     an operator, the record's value and the field's known values; the syntax error underlined at its line and
     column and said under the box; the lint's word on fields this kind never carries or values of the wrong
     type, underlined where they are. Format (compact or one condition per line), undo and redo, the syntax
     card. v-model is the rule's one string. -->
<template>
  <div class="min-w-0" data-rule-editor>
    <div v-if="!readonly" class="mb-1.5 flex flex-wrap items-center gap-1 text-12">
      <button type="button" class="rounded-4 px-1.5 py-0.5 text-content-muted hover:bg-surface-sunken hover:text-content disabled:opacity-40" :disabled="!rule.canUndo.value" title="Undo" @click="rule.undo">undo</button>
      <button type="button" class="rounded-4 px-1.5 py-0.5 text-content-muted hover:bg-surface-sunken hover:text-content disabled:opacity-40" :disabled="!rule.canRedo.value" title="Redo" @click="rule.redo">redo</button>
      <span class="mx-1 h-3 w-px bg-stroke" />
      <button type="button" class="rounded-4 px-1.5 py-0.5 text-content-muted hover:bg-surface-sunken hover:text-content disabled:opacity-40" :disabled="rule.broken.value" title="One line" @click="rule.format('compact')">one line</button>
      <button type="button" class="rounded-4 px-1.5 py-0.5 text-content-muted hover:bg-surface-sunken hover:text-content disabled:opacity-40" :disabled="rule.broken.value" title="One condition per line" @click="rule.format('multiline')">one per line</button>
      <span class="flex-1" />
      <RuleSyntaxCard v-if="syntaxCard" :context="context" />
    </div>
    <UxCodeEditor
      ref="editor"
      :model-value="modelValue"
      :label="label"
      :segments="segments"
      :marks="marks"
      :error-at="rule.errorAt.value"
      :complete="complete"
      :placeholder="placeholder"
      :min-rows="minRows"
      :readonly="readonly"
      @update:model-value="(v: string) => rule.type(v)"
      @caret="(s: number, e: number) => rule.selectAt(s, e)"
    />
    <div v-if="rule.broken.value" class="mt-1 text-12 text-rose-600 dark:text-rose-400" data-syntax-error>
      <template v-if="rule.syntax.value">Line {{ rule.syntax.value.line }}, column {{ rule.syntax.value.column }}: {{ rule.syntax.value.reason }}</template>
      <template v-else>{{ rule.errorText.value }}</template>
    </div>
    <div v-else-if="rule.editError.value" class="mt-1 text-12 text-rose-600 dark:text-rose-400">{{ rule.editError.value }}</div>
    <ul v-if="rule.issues.value.length" class="m-0 mt-1 list-none space-y-0.5 p-0">
      <li v-for="i in rule.issues.value" :key="i.code + i.id" class="text-12" :class="i.level === 'error' ? 'text-rose-600 dark:text-rose-400' : i.level === 'warning' ? 'text-orange-600 dark:text-orange-300' : 'text-content-subtle'" :data-issue="i.code">{{ i.message }}</li>
    </ul>
    <div v-if="!rule.engine" class="mt-1 text-12 text-content-subtle">No rule engine was provided: the text is painted by a lexer and not checked.</div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { fieldAt, fieldsFor } from '$layer/utils/rulekit/context'
import { useRule } from '$layer/utils/rulekit/useRule'
import { paintRule, type Mark } from '$layer/utils/rulekit/paint'
import { offsetMap } from '$layer/utils/rulekit/source-map'
import { completeRule, inputFields, type Completion, type InputField } from '$layer/utils/rulekit/complete'
import { kindOf } from '$layer/utils/rulekit/words'
import { literalFor } from '$layer/utils/rulekit/operators'

const props = withDefaults(defineProps<{
  context?: RuleContext
  /** a record: its values are offered after an operator, and its fields beside the catalog's */
  record?: Record<string, unknown>
  label?: string
  placeholder?: string
  minRows?: number
  readonly?: boolean
  /** show the syntax card in the toolbar */
  syntaxCard?: boolean
}>(), { label: 'Rule', placeholder: 'event.type == "exec" && exec.program == "gh"', minRows: 3, readonly: false, syntaxCard: true })

const modelValue = defineModel<string>({ default: '' })
const rule = useRule(modelValue, { context: toRef(props, 'context'), record: () => props.record })
const editor = ref<{ focus(): void; setSelection(s: number, e: number): void }>()

// tokens belong to the text only when the latest parse is of this text
const segments = computed(() => paintRule(modelValue.value, rule.parsed.value?.ok ? rule.parsed.value.tokens : undefined))

const ISSUE: Record<string, string> = {
  error: 'underline decoration-wavy decoration-rose-500 underline-offset-4',
  warning: 'underline decoration-wavy decoration-orange-500 underline-offset-4',
  note: 'underline decoration-dotted decoration-grey-400 underline-offset-4',
}
const marks = computed<Mark[]>(() => {
  const map = offsetMap(modelValue.value)
  const out: Mark[] = rule.issues.value.map((i) => ({ start: map.toUtf16(i.span.start), end: map.toUtf16(i.span.end), className: ISSUE[i.level]! }))
  const sel = rule.selected.value
  // the node the caret is in, unless it's a whole and/or
  if (sel && !(sel.kind === 'binary' && (sel.operator === 'and' || sel.operator === 'or'))) out.push({ start: map.toUtf16(sel.span.start), end: map.toUtf16(sel.span.end), className: 'bg-primary/10 rounded-4' })
  return out
})

// completion: the catalog's fields for the rule's kind, the record's beside them (Kamal's completeRule)
const kind = computed(() => kindOf(rule.shown.value?.ast, props.context)?.kind)
const recordFields = computed<InputField[]>(() => (props.record ? inputFields(JSON.stringify(props.record)) : []))
const fields = computed<InputField[]>(() => {
  const ctx = props.context
  const catalog = ctx ? fieldsFor(ctx, kind.value).map((f) => ({ path: f.path, detail: f.type })) : []
  const seen = new Set(catalog.map((f) => f.path))
  return [...catalog, ...recordFields.value.filter((f) => !seen.has(f.path)).map((f) => ({ path: f.path, detail: 'in the record' }))]
})
/** After an operator his completer offers the field's "detail" as the value; ours is a type, so offer real values. */
function complete(value: string, caret: number): Completion | undefined {
  const c = completeRule(value, caret, fields.value)
  if (!c || c.items[0]?.kind !== 'value') return c
  const before = value.slice(0, c.from).trimEnd()
  const path = /([A-Za-z_][\w.]*)\s*(==|!=|>=|<=|>|<|\b(?:contains|eq|ne|gt|ge|lt|le))$/i.exec(before)?.[1]
  if (!path) return undefined
  const f = props.context ? fieldAt(props.context, path) : undefined
  const fromRecord = recordFields.value.find((x) => x.path === path)
  const items = [
    ...(fromRecord && fromRecord.detail !== 'list' && !fromRecord.detail.endsWith('…') ? [{ label: fromRecord.detail, detail: 'in the record', kind: 'value' as const }] : []),
    ...[...(f?.values ?? []), ...(f?.samples ?? []).map(String)].map((v) => ({ label: literalFor(v, f?.type ?? 'text'), detail: f?.values?.includes(v) ? '' : 'seen', kind: 'value' as const })),
  ]
  const seen = new Set<string>()
  const unique = items.filter((i) => !seen.has(i.label) && seen.add(i.label))
  return unique.length ? { from: c.from, items: unique.slice(0, 8) } : undefined
}

defineExpose({ rule, focus: () => editor.value?.focus() })
</script>
