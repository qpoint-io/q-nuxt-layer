// c165 Phase 3 (2026-11-23): the state behind a check (analysis §5, "Explaining a result"). A rule and a record, or
// the trace recorded where the rule actually ran, become: the parse, the evaluation, the steps with the deciding
// path marked (deciding.ts), the "why", and the fields the rule read. Every check component takes the same three
// inputs and reads them through this, so RuleVerdict, RuleWhy, RuleTrace and RuleRecord can each stand alone.
//
// A recorded trace (or a whole recorded result) wins over evaluating here: it is what happened where the rule
// ran, which the browser can't always reproduce (a judge call, a fact the row didn't keep: C11). On the server
// the engine answers `{ ok: false }`, so a check renders its waiting state and fills in once mounted.
import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { EvalResponse, ParseResponse, Status, TraceNode } from './engine'
import { useRuleEngine } from './inject'
import { readsAll, stepsOf, whyOf } from './deciding'

export interface CheckSource {
  rule: MaybeRefOrGetter<string>
  /** the record the rule is checked against, here */
  record?: MaybeRefOrGetter<unknown>
  /** the trace recorded where the rule ran, instead of evaluating here */
  trace?: MaybeRefOrGetter<TraceNode | undefined>
  /** or a whole evaluation the caller already has */
  result?: MaybeRefOrGetter<EvalResponse | undefined>
}

export function useCheck(src: CheckSource) {
  const engine = useRuleEngine()
  const parsed = shallowRef<ParseResponse>()
  /** the rule `parsed` was parsed from (each step's text is sliced from it) */
  const source = shallowRef('')
  const result = shallowRef<EvalResponse>()
  let seq = 0
  watch(
    [() => toValue(src.rule), () => toValue(src.record), () => toValue(src.trace), () => toValue(src.result)],
    async ([rule, record, trace, given]) => {
      if (!engine) return
      const mine = ++seq
      const p = await engine.parse(rule ?? '')
      const r: EvalResponse | undefined = given
        ?? (trace ? { ok: true, status: trace.status === 'pruned' ? 'unknown' : trace.status, trace, missingFields: trace.missingFields, value: trace.value } : undefined)
        ?? (record !== undefined && p.ok ? await engine.evaluate(rule, record) : undefined)
      if (mine !== seq) return
      source.value = rule ?? ''
      parsed.value = p
      result.value = r
    },
    { immediate: true },
  )
  const root = computed(() => stepsOf(parsed.value?.ok ? parsed.value.ast : undefined, parsed.value?.tokens, result.value?.trace, source.value))
  /** the result's status; an evaluation the engine refused (an unknown function) is an error */
  const status = computed<Status | undefined>(() => (result.value ? (result.value.ok ? result.value.status : 'error') : undefined))
  return {
    engine,
    parsed,
    result,
    root,
    status,
    why: computed(() => whyOf(root.value)),
    reads: computed(() => readsAll(root.value)),
    missing: computed(() => result.value?.missingFields ?? []),
    error: computed(() => result.value?.error),
  }
}

export type CheckState = ReturnType<typeof useCheck>
