// c165 Phase 2 (2026-11-23): useRuleFilter, a page's rows through one rule (analysis §6; C6, C7).
//
//   const f = useRuleFilter(rule, records)       // both refs or getters; records are the rows as the rule reads them
//   f.verdicts.value[i].status                    // 'passed' shows row i; 'missing' couldn't be checked
//   f.summary.value                               // shown, hidden, unknown (and which fields were missing), errors
//
// The engine decides every row (plan §3 rule 2). While the rule doesn't parse, the last verdicts stay (the bar
// keeps showing what it showed) and `error` says why. Evaluations race-proof: only the latest run lands.
import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Engine } from './engine'
import { useRuleEngine } from './inject'
import { evaluateRows, summarize, type RowVerdict } from './filter'

export function useRuleFilter(rule: MaybeRefOrGetter<string>, records: MaybeRefOrGetter<Record<string, unknown>[]>, opts: { engine?: Engine | null } = {}) {
  const engine = opts.engine === undefined ? useRuleEngine() : opts.engine
  const verdicts = shallowRef<RowVerdict[]>([])
  const error = shallowRef<string>()
  const pending = shallowRef(true)
  let seq = 0
  watch(
    [() => toValue(rule), () => toValue(records)],
    async ([text, rows]) => {
      if (!engine) { pending.value = false; error.value = 'No rule engine was provided.'; return }
      const mine = ++seq
      pending.value = true
      const res = await evaluateRows(engine, text, rows)
      if (mine !== seq) return
      pending.value = false
      if (!res.ok) { error.value = res.error; return }
      error.value = undefined
      verdicts.value = res.verdicts
    },
    { immediate: true },
  )
  const summary = computed(() => summarize(verdicts.value))
  /** the indexes shown */
  const shown = computed(() => verdicts.value.flatMap((v, i) => (v.status === 'passed' ? [i] : [])))
  /** the indexes that couldn't be checked */
  const unknown = computed(() => verdicts.value.flatMap((v, i) => (v.status === 'missing' || v.status === 'unknown' ? [i] : [])))
  return { verdicts, summary, shown, unknown, error, pending }
}
