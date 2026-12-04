// c165 Phase 0 (2026-11-23): the kit's protocol with its host (analysis §1, §5; plan §3 rule 3).
//
// The engine knows the language. It doesn't know what a rule is about: which fields exist and their
// types, which functions and macros the host registers, what a pass means here, or what this host's
// engine can run. A context carries exactly those, and nothing else crosses the boundary: every
// rule component takes the rule as a string and reads one context.
//
// No context invents a field (plan §3 rule 3). Each one names the file it was written from, at a
// commit, in `source`; design's scripts/c165-rulekit-check.mts parses every path through the engine.
import type { Status } from './engine'

/** The value types a field can hold, as a picker and a value input need them. */
export type FieldType =
  | 'text'
  | 'number'
  | 'flag' // true / false
  | 'list' // a list; `of` says of what. `==` on a list passes when any element does (analysis §2, trap 3)
  | 'map' // string keys to values (`env["HOME"]`, `labels.env`)
  | 'json' // a provider-shaped document (tool arguments): any path under it, types unknown
  | 'ip'
  | 'url'

/**
 * Where a field's value comes from, in c158's three tags (design's app/data/c158/tags.ts):
 * `sensor` in the stream as sent, `derived` computable from it, `synthetic` not in the stream.
 * For a Sentinel fact the stream is the audit row it produced: a fact the rule read and the row
 * didn't keep is `synthetic` here, in the sense of c158's label "not in the stream" (C11, K7).
 */
export type Provenance = 'sensor' | 'derived' | 'synthetic'

export interface RuleField {
  path: string
  type: FieldType
  /** element type of a list, value type of a map */
  of?: FieldType
  /** absent when unobserved; a rule on it can come back unknown */
  optional?: boolean
  /** one value at a time: the host can't take a list here (an endpoint's `?agent=`), so the chips replace rather than add */
  single?: boolean
  description: string
  /** how a sentence names it ("the destination port"); the path when absent (words.ts) */
  noun?: string
  /** the closed set of values, when the source declares one */
  values?: string[]
  /** real values seen, for suggestions and the field picker */
  samples?: (string | number | boolean)[]
  /** the kinds of record that carry it (Sentinel: event types; controls: signals). Absent = all */
  kinds?: string[]
  /** where the value comes from, when a recording says (see Provenance) */
  provenance?: Provenance
  /** how: the audit row's key, or how it is computed from the row */
  from?: string
}

export interface RuleParam {
  name: string
  type: FieldType | 'any'
  optional?: boolean
  /** passed by name: `criteria={…}` */
  named?: boolean
  description?: string
}

export interface RuleFunction {
  name: string
  doc: string
  params: RuleParam[]
  returns: FieldType | 'any'
  /** a condition that calls it costs something the others don't (a model call, C16) */
  cost?: string
  /** how a sentence says a call to it; `{param}` is that argument (words.ts). Absent: the call's own text */
  phrase?: string
  /** the engine the host hands in (the browser's WASM) registers it; when not, a rule that reaches it comes back as an error */
  inBrowser: boolean
  source: string
}

export interface RuleMacro {
  name: string
  doc: string
  /** the rule text it stands for */
  body: string
  inBrowser: boolean
  source: string
}

/** The words for each status, in this host's terms (plan §3 rule 5: the kit never prints Pass or Fail). */
export interface RuleWords {
  /** what the rule is, in a sentence's subject: "this policy", "this filter" */
  subject: string
  /** what a record is called here: "operation", "row" */
  record: string
  /** the short word for each status, for a pill or a verdict */
  status: Record<Status, string>
  /** the same, as a sentence about one record; `{field}` is the first missing field */
  sentence: Record<Status, string>
}

/** What this host's engine can run (analysis §5). One builder serves the whole language and qdash's four clauses. */
export interface RuleLimits {
  engine: 'rulekit' | 'hand-written'
  /** and/or groups and nesting */
  groups: boolean
  /** or, beside and */
  or: boolean
  /** not, as a wrapper */
  not: boolean
  maxConditions?: number
  /** the operators this host can run, in rulekit's spelling */
  operators: string[]
  functions: boolean
  /** a missing field: `unknown` (rulekit), or what the hand-written engine does instead */
  missing: 'unknown' | 'false' | 'is-not passes'
  /** does `==` ignore case */
  caseBlind: boolean
  /** differences from rulekit a printer has to keep, in words */
  notes: string[]
}

/** A kind of record, which decides the fields that exist (analysis §4: the kind comes first). */
export interface RuleKind {
  id: string
  label: string
  description: string
  /** the guard a rule on this kind starts with, e.g. `event.type == "exec"` */
  guard?: string
}

export interface RuleContext {
  id: string
  label: string
  /** what a rule is about here, in a sentence */
  about: string
  /** the files it was written from */
  source: { repo: string; ref: string; paths: string[]; note?: string }
  /** the field a rule's first condition is on, when the kind decides the fields */
  kindField?: string
  kinds?: RuleKind[]
  fields: RuleField[]
  functions: RuleFunction[]
  macros: RuleMacro[]
  words: RuleWords
  limits: RuleLimits
}

/** The fields one kind of record carries (all of them when the context has no kinds). */
export function fieldsFor(ctx: RuleContext, kind?: string): RuleField[] {
  if (!kind) return ctx.fields
  return ctx.fields.filter((f) => !f.kinds || f.kinds.includes(kind))
}

export function fieldAt(ctx: RuleContext, path: string): RuleField | undefined {
  return ctx.fields.find((f) => f.path === path)
}

/** Fill a sentence's `{field}`. */
export function say(ctx: RuleContext, status: Status, field?: string): string {
  return ctx.words.sentence[status].replace('{field}', field ?? 'a field')
}
