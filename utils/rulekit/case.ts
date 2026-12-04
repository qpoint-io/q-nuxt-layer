// c165 Phase 0 (2026-11-23): a case is a rule, a record, and the outcome it should have (analysis §3:
// "Samples are cases. That is a test suite that hasn't been told it is one"). Cases are how the check
// (Phase 3) is tested, how a policy is written (Phase 4: its cases saved beside it), and the material
// for every capture. design's scripts/c165-rulekit-check.mts runs them all through the engine.
//
// A case from a recording also says what happened where it ran (`recorded`), how the record was rebuilt
// from what the row kept (`facts`, in c158's tags), and, when the lab can't reproduce that outcome, why
// (`gap`). That is call C11 in data: "Recomputed from this row with the policy as it is now."
import type { Status } from './engine'
import type { Provenance } from './context'

export interface RuleCase {
  id: string
  /** the context the rule is written in (design's lab keeps its contexts in app/rulekit/contexts) */
  context: string
  /** the rule's name where it lives: a policy's title, a target's title, a sample policy */
  policy: string
  rule: string
  label: string
  /** why this record gets its outcome */
  description: string
  /** the record, as the rule reads it */
  input: Record<string, unknown>
  /** what the engine says (the browser's, the one the host hands in) */
  expect: Exclude<Status, 'pruned'>
  /** what happened where the rule actually ran */
  recorded?: {
    matched: boolean
    /** the host's word for it: allowed / flagged / denied, tapped / not_tapped */
    outcome: string
    at: string
    entity?: string
    /** the record it came from, by type */
    from: string
  }
  /** for a rebuilt record, where each fact came from */
  facts?: Record<string, Provenance>
  /** why the browser's answer differs from the recorded one, when it does */
  gap?: string
  source: string
}

/** What RuleCases needs of a case: a name, a record and the outcome it should have. */
export type CaseLike = Pick<RuleCase, 'id' | 'label' | 'input' | 'expect'> & { description?: string }

/** Does the engine's status agree with what was recorded (a pass is a match)? */
export const agreesWithRecord = (c: RuleCase, status: Status) =>
  !c.recorded || (status === 'passed') === c.recorded.matched
