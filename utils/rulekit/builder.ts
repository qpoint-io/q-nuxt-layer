// c165 Phase 1 (2026-11-23): what RuleBuilder shares with its groups and conditions (Kamal's BuilderCtx, in
// Vue's provide/inject). The builder owns the one string through useRule; a row edits its condition's text,
// the builder re-prints the model and checks that the engine parses it before it becomes the rule (the
// demo validates the same way), so a half-typed value never breaks the rule underneath it.
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { RuleContext, RuleLimits } from './context'
import type { RuleModel } from './rule-model'
import type { RuleState } from './useRule'

export interface BuilderShared {
  rule: RuleState
  context: Ref<RuleContext | undefined>
  limits: ComputedRef<RuleLimits>
  /** the kind the rule's guard names, which narrows the fields */
  kind: ComputedRef<string | undefined>
  /** the guard's node, drawn as the kind picker above the rows rather than as a row */
  guardId: ComputedRef<string | undefined>
  /** a record is being evaluated: rows show their status and the field's value */
  evaluated: ComputedRef<boolean>
  readonly: ComputedRef<boolean>
  /** replace the model; resolves false (and leaves the rule) when the result doesn't parse */
  apply(next: RuleModel | undefined, why: string): Promise<boolean>
  /** the last edit the engine refused, with the row it came from */
  refused: Ref<{ id?: string; message: string } | undefined>
  /** how many conditions the rule has, for maxConditions */
  conditions: ComputedRef<number>
  /** the row under the pointer and the one being dragged */
  dragging: Ref<string | undefined>
}

export const BUILDER: InjectionKey<BuilderShared> = Symbol('rule-builder')

export const ALL_LIMITS: RuleLimits = {
  engine: 'rulekit',
  groups: true,
  or: true,
  not: true,
  operators: ['==', '!=', '>', '>=', '<', '<=', 'in', 'not in', 'contains', 'not contains', 'matches', 'not matches', '??'],
  functions: true,
  missing: 'unknown',
  caseBlind: false,
  notes: [],
}

/** Count the conditions in a model. */
export function countConditions(m: RuleModel | undefined): number {
  if (!m) return 0
  if (m.kind === 'cond') return 1
  if (m.kind === 'not') return countConditions(m.item)
  return m.items.reduce((n, i) => n + countConditions(i), 0)
}
