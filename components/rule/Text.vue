<!-- RuleText (c165 Phase 1): a rule as highlighted text, inline or as a block, everywhere a rule is printed
     today as plain mono (analysis §5). It paints from the engine's tokens: given as `tokens` (a component that
     only shows a rule works from tokens it is given, plan §3 rule 6), or parsed here when the host provided an
     engine, or, failing both, from the fallback lexer, so it never waits on anything to draw. With a `trace`,
     each condition is tinted by its status, the word in its tooltip from the context. -->
<template>
  <component
    :is="block ? 'pre' : 'code'"
    class="font-mono text-content"
    :class="block ? 'm-0 whitespace-pre-wrap break-words rounded-8 bg-surface-sunken px-3 py-2 text-13 leading-6' : 'whitespace-pre-wrap'"
    :data-rule-text="painted ? 'engine' : 'lexer'"
  ><span
    v-for="(p, i) in layers"
    :key="i"
    :class="p.className"
    :title="p.title"
  >{{ p.text }}</span></component>
</template>

<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import { flattenAST, type AstNode, type ParseResponse, type Token, type TraceNode, type Status } from '$layer/utils/rulekit/engine'
import { spanKey } from '$layer/utils/rulekit/ast'
import type { RuleContext } from '$layer/utils/rulekit/context'
import { useRuleEngine } from '$layer/utils/rulekit/inject'
import { layered, paintRule, type Mark } from '$layer/utils/rulekit/paint'
import { offsetMap } from '$layer/utils/rulekit/source-map'
import { STATUS_LOOK } from '$layer/utils/rulekit/status'

const props = withDefaults(defineProps<{
  rule: string
  /** the engine's tokens for `rule`, when the caller has them */
  tokens?: Token[]
  /** and its tree, which tells a trace's and/or steps from its conditions */
  ast?: AstNode
  /** parse `rule` here when no tokens are given and an engine is provided */
  parse?: boolean
  /** an evaluation's trace: each condition tinted by its status */
  trace?: TraceNode
  /** the host, for the status words in the tint's tooltip */
  context?: RuleContext
  /** more ranges to draw under the text (UTF-16), e.g. the selected node */
  marks?: Mark[]
  /** a block (pre, wrapped, on a sunken ground) rather than inline code */
  block?: boolean
}>(), { parse: true, block: false })

const engine = useRuleEngine()
const own = shallowRef<ParseResponse | undefined>()
const tokens = computed(() => props.tokens ?? own.value?.tokens)
const ast = computed(() => props.ast ?? own.value?.ast)
const painted = computed(() => !!tokens.value?.length)

async function reparse() {
  if ((props.tokens && (props.ast || !props.trace)) || !props.parse || !engine) { own.value = undefined; return }
  const text = props.rule
  const r = await engine.parse(text)
  if (text === props.rule) own.value = r.ok ? r : undefined
}
onMounted(reparse)
watch(() => [props.rule, props.tokens, props.parse], () => { if (typeof window !== 'undefined') reparse() })

// a trace step is a join (and/or) or a not when its span is such a node in the tree; everything else that
// decides is a condition, tinted once (its field and value aren't tinted again)
const kindBySpan = computed(() => new Map(flattenAST(ast.value).map((n) => [spanKey(n.span), n])))
const isStructure = (t: TraceNode) => {
  const n = t.span ? kindBySpan.value.get(spanKey(t.span)) : undefined
  return !!n && ((n.kind === 'binary' && (n.operator === 'and' || n.operator === 'or')) || n.kind === 'unary')
}
const traceMarks = computed<Mark[]>(() => {
  if (!props.trace || !ast.value) return []
  const map = offsetMap(props.rule)
  const out: Mark[] = []
  const walk = (t: TraceNode) => {
    if (t.span && !isStructure(t)) {
      const status = (t.pruned ? 'pruned' : t.status) as Status
      out.push({ start: map.toUtf16(t.span.start), end: map.toUtf16(t.span.end), className: `rounded-4 ${STATUS_LOOK[status].tint}`, title: props.context?.words.status[status] ?? status })
      return // a condition's own children (its field, its value) aren't tinted again
    }
    t.children?.forEach(walk)
  }
  walk(props.trace)
  return out
})

const layers = computed(() => layered(props.rule, paintRule(props.rule, tokens.value), [...traceMarks.value, ...(props.marks ?? [])]))
</script>
