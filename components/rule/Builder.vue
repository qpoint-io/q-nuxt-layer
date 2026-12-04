<!-- RuleBuilder (c165 Phase 1): a rule as a tree of groups and conditions (analysis §5). v-model is the rule's
     one string (plan §3 rule 1): every edit is a change to the builder's model, re-printed and checked by the
     engine before it becomes the string; nothing else keeps a copy. When the context's records come in kinds
     (Sentinel's event.type, a control's signal), the kind is chosen first and narrows the fields (analysis §4).
     `limits` (the context's, unless given) is what the host's engine can run, so the same builder serves the
     whole language and qdash's four clauses (C10, C12). With a `record`, each row shows how it decided.
     While the text doesn't parse, the last version that did stays on screen, marked, with the error. -->
<template>
  <div class="min-w-0 text-13" :data-rule-builder="rule.stale.value ? 'stale' : 'fresh'">
    <!-- the kind, first -->
    <div v-if="kinds.length" class="mb-2 flex flex-wrap items-center gap-1.5 text-13">
      <span class="text-content-subtle">When</span>
      <SentenceSelect :model-value="kind ?? ''" :disabled="readonly" @update:model-value="(v: string | number) => setKind(String(v))">
        <option value="">any {{ ctx?.words.record ?? 'record' }}</option>
        <option v-for="k in kinds" :key="k.id" :value="k.id">{{ k.label.toLowerCase() }}</option>
      </SentenceSelect>
      <span v-if="kind" class="font-mono text-12 text-content-subtle">{{ ctx?.kindField }} == "{{ kind }}"</span>
    </div>

    <div v-if="rule.stale.value" class="mb-2 rounded-8 border border-orange-500/50 bg-orange-500/10 px-3 py-1.5 text-12 text-content" data-stale>
      <span class="font-semi">The text doesn't parse</span><template v-if="rule.syntax.value"> at line {{ rule.syntax.value.line }}, column {{ rule.syntax.value.column }}: {{ rule.syntax.value.reason }}</template><template v-else>: {{ rule.errorText.value }}</template>.
      The builder shows the last version that did.
    </div>
    <div v-else-if="rule.broken.value && !rule.shown.value" class="mb-2 rounded-8 border border-rose-500/50 bg-rose-500/10 px-3 py-1.5 text-12 text-content" data-broken>
      <span class="font-semi">The text doesn't parse:</span> {{ rule.errorText.value }}
    </div>

    <div v-if="!engine" class="rounded-8 border border-dashed border-stroke-strong px-3 py-2 text-12 text-content-muted">No rule engine was provided, so this rule can't be edited here. <RuleText :rule="modelValue" /></div>
    <div v-else-if="!modelValue.trim()" class="rounded-8 border border-dashed border-stroke-strong px-3 py-3 text-13 text-content-muted" data-empty>
      No conditions yet: {{ ctx?.words.subject ?? 'this rule' }} matches every {{ ctx?.words.record ?? 'record' }}.
      <button v-if="!readonly" type="button" class="ml-1 text-primary hover:underline" @click="startEmpty">+ condition</button>
    </div>
    <div v-else-if="body" :class="rule.stale.value ? 'opacity-60' : ''">
      <RuleGroup :group="body" />
    </div>
    <div v-else-if="!rule.parsed.value" class="text-12 text-content-subtle">Reading the rule…</div>

    <div v-if="refused && !refused.id" class="mt-2 text-12 text-rose-600 dark:text-rose-400">{{ refused.message }}</div>
    <div v-if="hasComments && !readonly" class="mt-2 text-11 text-content-subtle">A change here drops the rule's comments (rulekit can't keep them through a structural edit yet: ask K4).</div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref, toRef } from 'vue'
import type { RuleContext, RuleLimits } from '$layer/utils/rulekit/context'
import { fieldsFor } from '$layer/utils/rulekit/context'
import { ALL_LIMITS, BUILDER, countConditions, type BuilderShared } from '$layer/utils/rulekit/builder'
import { useRule } from '$layer/utils/rulekit/useRule'
import { print, update, type RuleModel } from '$layer/utils/rulekit/rule-model'
import { kindOf } from '$layer/utils/rulekit/words'
import { literalFor } from '$layer/utils/rulekit/operators'

const props = withDefaults(defineProps<{
  /** the host: fields, kinds, words, limits */
  context?: RuleContext
  /** a record to evaluate against: each row shows its status and the field's value */
  record?: Record<string, unknown>
  /** what the host's engine runs; the context's when not given */
  limits?: RuleLimits
  readonly?: boolean
}>(), { readonly: false })

const modelValue = defineModel<string>({ default: '' })
const emit = defineEmits<{ refused: [message: string] }>()

const ctx = toRef(props, 'context')
const rule = useRule(modelValue, { context: ctx, record: () => props.record })
const engine = rule.engine
const limits = computed(() => props.limits ?? props.context?.limits ?? ALL_LIMITS)
const kinds = computed(() => (props.context?.kindField ? props.context.kinds ?? [] : []))
const kindHit = computed(() => kindOf(rule.shown.value?.ast, props.context))
const kind = computed(() => kindHit.value?.kind)
const refused = ref<{ id?: string; message: string }>()

/** The root as the builder draws it: always a group, so a one-condition rule still has a group's controls. */
const body = computed<Extract<RuleModel, { kind: 'group' }> | undefined>(() => {
  const m = rule.model.value
  if (!m) return undefined
  return m.kind === 'group' ? m : { kind: 'group', id: '\u0000root', op: 'and', items: [m] }
})

async function apply(next: RuleModel | undefined, why: string): Promise<boolean> {
  // the virtual root is a group of one: print what it holds
  const unwrap = (m: RuleModel | undefined) => (m && m.kind === 'group' && m.id === '\u0000root' && m.items.length === 1 ? m.items[0] : m)
  const text = next ? print(unwrap(next)!) : ''
  refused.value = undefined
  if (!text.trim()) { rule.replace(''); return true }
  if (!engine) return false
  const r = await engine.parse(text)
  if (!r.ok) {
    refused.value = { message: `That change doesn't parse, so the rule wasn't changed (${why}): ${r.error?.split('\n').at(-1) ?? 'syntax error'}` }
    emit('refused', refused.value.message)
    return false
  }
  rule.replace(text)
  return true
}

/** Set, change or remove the guard that names the kind. */
async function setKind(next: string) {
  const ctx = props.context
  if (!ctx?.kindField) return
  const guard = next ? `${ctx.kindField} == ${literalFor(next, 'text')}` : ''
  const m = rule.model.value
  const hit = kindHit.value
  if (hit && m) {
    // the guard is the first and-ed condition: replace it, or drop it
    const replaced = guard ? update(m, hit.node.id, () => ({ kind: 'cond', id: hit.node.id, text: guard })) : update(m, hit.node.id, () => undefined)
    await apply(replaced, 'kind')
  } else if (guard && engine) {
    // no guard yet: put it in front, and keep an or-rule whole behind it
    const rest = modelValue.value.trim()
    const text = rest ? `${guard} and ${/\bor\b|\|\|/.test(rest) && !/^\(.*\)$/s.test(rest) ? `(${rest})` : rest}` : guard
    const r = await engine.parse(text)
    if (r.ok) rule.replace(text)
    else refused.value = { message: `Couldn't add the kind: ${r.error?.split('\n').at(-1)}` }
  }
}

function startEmpty() {
  const f = props.context ? fieldsFor(props.context, kind.value).find((x) => x.path !== props.context!.kindField && ['text', 'number', 'flag'].includes(x.type)) : undefined
  const v = f ? (f.values?.[0] ?? (f.samples?.[0] !== undefined ? String(f.samples[0]) : f.type === 'number' ? '0' : f.type === 'flag' ? 'true' : '')) : 'value'
  rule.replace(f ? `${f.path} == ${literalFor(v, f.type)}` : 'field == "value"')
}

const hasComments = computed(() => /--|\/\*/.test(modelValue.value))

const shared: BuilderShared = {
  rule,
  context: ctx,
  limits,
  kind,
  guardId: computed(() => (kinds.value.length ? kindHit.value?.node.id : undefined)),
  evaluated: computed(() => props.record !== undefined && !!rule.result.value),
  readonly: computed(() => props.readonly),
  apply,
  refused,
  // the kind's guard isn't one of the host's conditions (a control's signal sits beside its four clauses)
  conditions: computed(() => countConditions(rule.model.value) - (kindHit.value ? 1 : 0)),
  dragging: ref<string>(),
}
provide(BUILDER, shared)

defineExpose({ rule })
</script>
