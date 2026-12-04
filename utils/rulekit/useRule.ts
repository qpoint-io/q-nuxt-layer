// c165 Phase 1 (2026-11-23): useRule, the state behind any rule a component shows or edits (analysis §5:
// "Kamal's use-playground.ts without the playground").
//
// One string is the state (plan §3 rule 1): the caller owns it (a v-model) and every edit goes back through
// it. From it this derives, through the engine: the latest parse and the last good one (`shown`, kept on
// screen while the text is broken, with `stale` set and the syntax error at its line and column); the
// nodes by id and by span; which and/or groups the source parenthesizes; the builder's model; and, given a
// record, the evaluation and its trace by span. Given a context, the lint. Edits: set (typing merges into
// one undo step), replace (one step), format, rewrite and remove (the engine's own), undo and redo.
//
// Adapted from ../rulekit demo/src/hooks/use-playground.ts at e463bae: the parse/evaluate effect, stale,
// nodeAtCaret, the typing merge and the undo stacks are his; storage, sharing, samples and the change log
// are the playground's and stay there.
import { computed, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { flattenAST, nodeRef, type AstNode, type EvalResponse, type Engine, type ParseResponse, type SourceResponse, type TraceNode } from './engine'
import { narrowestAt, parenthesized, parseSyntaxError, spanKey, type SyntaxError } from './ast'
import { fromAst, type RuleModel } from './rule-model'
import { offsetMap } from './source-map'
import type { RuleContext } from './context'
import { issuesById, lintRule, type Issue } from './lint'
import { useRuleEngine } from './inject'

/** Typing within this long of the previous change merges into one undo step (his MERGE_MS). */
const MERGE_MS = 800

export interface UseRuleOptions {
  engine?: Engine | null
  /** evaluate the rule against this record whenever either changes */
  record?: MaybeRefOrGetter<unknown>
  /** lint against this context */
  context?: MaybeRefOrGetter<RuleContext | undefined>
}

export function useRule(source: Ref<string>, opts: UseRuleOptions = {}) {
  const engine = opts.engine === undefined ? useRuleEngine() : opts.engine

  const parsed = shallowRef<ParseResponse>()
  const shown = shallowRef<ParseResponse>()
  const result = shallowRef<EvalResponse>()
  const pending = ref(false)
  const editError = ref<string>()

  let seq = 0
  watch(
    [source, () => toValue(opts.record)],
    async ([text, record]) => {
      if (!engine) return
      const mine = ++seq
      pending.value = true
      const p = await engine.parse(text)
      const r = p.ok && record !== undefined ? await engine.evaluate(text, record) : undefined
      if (mine !== seq) return
      parsed.value = p
      if (p.ok) shown.value = p
      result.value = r
      pending.value = false
    },
    { immediate: true },
  )

  const nodes = computed(() => flattenAST(shown.value?.ast))
  const byId = computed(() => new Map(nodes.value.map((n) => [n.id, n])))
  const bySpan = computed(() => {
    const m = new Map<string, AstNode>()
    for (const n of nodes.value) if (!m.has(spanKey(n.span))) m.set(spanKey(n.span), n)
    return m
  })
  const traceBySpan = computed(() => {
    const m = new Map<string, TraceNode>()
    const walk = (t: TraceNode) => {
      if (t.span && !m.has(spanKey(t.span))) m.set(spanKey(t.span), t)
      t.children?.forEach(walk)
    }
    if (result.value?.trace) walk(result.value.trace)
    return m
  })
  const grouped = computed(() => parenthesized(nodes.value, shown.value?.tokens ?? []))
  const model = computed<RuleModel | undefined>(() => (shown.value?.ast ? fromAst(shown.value.ast, grouped.value) : undefined))

  /** The text doesn't parse; `shown` is the last version that did. */
  const stale = computed(() => !!parsed.value && !parsed.value.ok && !!shown.value)
  const broken = computed(() => !!parsed.value && !parsed.value.ok)
  const syntax = computed<SyntaxError | undefined>(() => (broken.value && parsed.value?.error ? parseSyntaxError(parsed.value.error) : undefined))
  const errorText = computed(() => (broken.value ? parsed.value?.error : undefined))
  /** UTF-16 offset of the syntax error, for the editor's underline. */
  const errorAt = computed(() => {
    const s = syntax.value
    if (!s) return undefined
    const lines = source.value.split('\n')
    return lines.slice(0, s.line - 1).reduce((n, l) => n + l.length + 1, 0) + Math.max(0, s.column - 1)
  })

  const issues = computed<Issue[]>(() => {
    const ctx = toValue(opts.context)
    return ctx && shown.value?.ast && !stale.value ? lintRule(shown.value.ast, ctx) : []
  })
  const issuesByNode = computed(() => issuesById(issues.value))

  // selection: by id from a view, or by caret from the editor, re-resolved on every parse (his nodeAtCaret)
  const selectedId = ref<string>()
  const caret = ref<{ start: number; end: number }>()
  const hoveredId = ref<string>()
  const selected = computed<AstNode | undefined>(() => {
    if (caret.value) {
      if (!parsed.value?.ok) return undefined
      const map = offsetMap(source.value)
      return narrowestAt(nodes.value, map.toByte(caret.value.start), map.toByte(caret.value.end))
    }
    return selectedId.value ? byId.value.get(selectedId.value) : undefined
  })
  const hovered = computed(() => (hoveredId.value ? byId.value.get(hoveredId.value) : undefined))

  // history
  const past = ref<string[]>([])
  const future = ref<string[]>([])
  let lastTyped = 0
  function commit(next: string, typed: boolean) {
    if (next === source.value) return
    hoveredId.value = undefined
    const now = Date.now()
    if (!(typed && now - lastTyped < MERGE_MS)) past.value = [...past.value, source.value]
    lastTyped = typed ? now : 0
    future.value = []
    editError.value = undefined
    source.value = next
  }
  function apply(res: SourceResponse | ParseResponse, fallback: string) {
    if (!res.ok || res.source === undefined) {
      editError.value = res.error || fallback
      return false
    }
    commit(res.source, false)
    return true
  }
  const step = (from: Ref<string[]>, to: Ref<string[]>) => {
    const prev = from.value.at(-1)
    if (prev === undefined) return
    from.value = from.value.slice(0, -1)
    to.value = [...to.value, source.value]
    lastTyped = 0
    editError.value = undefined
    source.value = prev
  }

  return {
    engine,
    ready: computed(() => !!engine && !!parsed.value),
    pending,
    parsed,
    shown,
    stale,
    broken,
    syntax,
    errorText,
    errorAt,
    result,
    nodes,
    byId,
    bySpan,
    traceBySpan,
    grouped,
    model,
    issues,
    issuesByNode,
    selected,
    hovered,
    editError,
    select(node?: AstNode) { caret.value = undefined; selectedId.value = node?.id },
    selectAt(start: number, end: number) { caret.value = { start, end } },
    hover(node?: AstNode) { hoveredId.value = node?.id },
    /** typing: merges into the current undo step */
    type(next: string) { commit(next, true) },
    /** a whole-rule change from a view: one undo step */
    replace(next: string) { commit(next, false) },
    async format(mode: 'compact' | 'multiline') {
      if (!engine) return
      apply(await engine.format(source.value, mode), 'Couldn’t format the rule.')
    },
    async rewrite(node: AstNode, replacement: string, kind: 'operator' | 'node' = 'node') {
      if (!engine) return
      apply(await engine.rewrite(source.value, { target: nodeRef(node), replacement, kind, mode: 'source' }), 'Couldn’t apply the change.')
    },
    async remove(node: AstNode) {
      if (!engine) return
      if (apply(await engine.remove(source.value, nodeRef(node)), 'Couldn’t delete it.')) { selectedId.value = undefined; caret.value = undefined }
    },
    undo: () => step(past, future),
    redo: () => step(future, past),
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
  }
}

export type RuleState = ReturnType<typeof useRule>
