// c165 Phase 3 (2026-11-23): what decided a result (analysis §3, Clarify: "For a rule of any size the question is
// not 'show me every step' but 'which conditions decided this'. An or that passed was decided by its first passing
// branch; an and that failed, by its first failing condition. Show that path, fold the rest").
//
// The engine's trace has every step's status, value and span but not its operator, so the steps are the parsed
// rule's (the builder's model: and/or chains flattened, `not`, conditions) with each step's trace found by span.
// A step the engine never reached (inside a pruned branch) has no trace of its own and is "not checked".
//
// The deciding path, from the top:
//   and  passed → every item (each was needed)       failed → its first failing item
//   or   passed → its first passing item              failed → every item it checked
//   not         → its item (its sense inverted)
//   either, when it couldn't tell (missing, unknown, error) → the items that couldn't tell
// Its leaves are the "why": one or two conditions for a finding's line (RuleWhy), the open path in a trace (RuleTrace).
import { flattenAST, type AstNode, type Status, type Token, type TraceNode } from './engine'
import { parenthesized, spanKey } from './ast'
import { fromAst, type RuleModel } from './rule-model'
import { offsetMap } from './source-map'
import { literalKind } from './operators'

export interface Read {
  /** the field's path as the rule wrote it */
  path: string
  /** the record's value for it, when it has one */
  value?: unknown
  missing: boolean
}

export interface Step {
  id: string
  kind: 'and' | 'or' | 'not' | 'cond'
  node: AstNode
  /** a condition's text, or the group's */
  text: string
  /** the engine's status; a step it never reached is `pruned` (not checked) */
  status: Status
  trace?: TraceNode
  items: Step[]
  /** on the path that decided the whole result */
  deciding: boolean
  /** under an odd number of `not`s: its own status is the opposite of what it contributes */
  inverted: boolean
  /** a condition's fields, with what the record held (from the trace) */
  reads: Read[]
  /** a condition whose two sides can't be compared, in the person's terms (the engine's words in `title`) */
  mismatch?: { text: string; title: string }
}

/** Every step of a trace by its span. */
export function traceBySpan(trace?: TraceNode): Map<string, TraceNode> {
  const m = new Map<string, TraceNode>()
  const walk = (t: TraceNode) => {
    if (t.span && !m.has(spanKey(t.span))) m.set(spanKey(t.span), t)
    t.children?.forEach(walk)
  }
  if (trace) walk(trace)
  return m
}

const typeOfValue = (v: unknown) => (typeof v === 'string' ? 'text' : typeof v === 'number' ? 'a number' : typeof v === 'boolean' ? 'true or false' : Array.isArray(v) ? 'a list' : v && typeof v === 'object' ? 'an object' : 'null')
const PLURAL: Record<string, string> = { text: 'text', number: 'numbers', flag: 'true or false', pattern: 'a pattern', ip: 'addresses', list: 'lists', object: 'objects' }

/** What the rule's side of a comparison is, in words: "a number", "a list of numbers". */
export function ruleSideOf(rhs: AstNode | undefined): string {
  const k = literalKind(rhs)
  if (k !== 'list') return k ? (k === 'number' ? 'a number' : k === 'flag' ? 'true or false' : k === 'ip' ? 'an address' : k) : 'a value'
  const kinds = [...new Set((rhs?.children ?? []).map(literalKind))]
  return kinds.length === 1 && kinds[0] ? `a list of ${PLURAL[kinds[0]] ?? kinds[0]}` : 'a list of mixed values'
}

/**
 * A type mismatch on a condition, in the person's terms: what the record holds against what the rule wrote. The
 * engine's own diagnostic reads `in` as the list containing the value ("array contains string"), backwards for a
 * person, so it is the line's tooltip, not its words.
 */
export function mismatchOf(node: AstNode | undefined, trace: TraceNode | undefined, lhsTrace: TraceNode | undefined): { text: string; title: string } | undefined {
  const d = trace?.diagnostics?.[0]
  if (!d || !node) return undefined
  const held = lhsTrace && !lhsTrace.missingFields?.length ? typeOfValue(lhsTrace.value) : undefined
  const words = held ? `${held[0]!.toUpperCase()}${held.slice(1)} compared with ${ruleSideOf(node.children?.[1])}` : 'Values that can\'t be compared'
  return { text: `${words}: this never matches.`, title: d.Message }
}

/** The fields a condition reads, with the record's values, from its trace. */
function readsOf(node: AstNode, byTrace: Map<string, TraceNode>): Read[] {
  const out: Read[] = []
  for (const n of flattenAST(node)) {
    if (n.kind !== 'path') continue
    const path = n.path || n.text
    if (out.some((r) => r.path === path)) continue
    const t = byTrace.get(spanKey(n.span))
    if (!t) continue
    const missing = !!t.missingFields?.length || t.status === 'missing'
    out.push(missing ? { path, missing } : { path, value: t.value, missing })
  }
  return out
}

type Slice = (n: AstNode) => string

function build(model: RuleModel, byId: Map<string, AstNode>, byTrace: Map<string, TraceNode>, pruned: boolean, inverted: boolean, slice?: Slice): Step {
  const node = byId.get(model.id)!
  const trace = byTrace.get(spanKey(node.span))
  const reached = !!trace && !pruned && !trace.pruned && trace.status !== 'pruned'
  const status: Status = reached ? trace!.status : 'pruned'
  // a step's text is the author's, sliced from the rule by its span, when the rule is given: the engine's tree prints
  // its own spelling (`matches` comes back as `=~`)
  const text = slice?.(node) || (model.kind === 'cond' ? model.text : node.text)
  const step: Step = { id: model.id, kind: model.kind === 'group' ? model.op : model.kind, node, text, status, trace, items: [], deciding: false, inverted, reads: [] }
  if (model.kind === 'group') step.items = model.items.map((m) => build(m, byId, byTrace, !reached, inverted, slice))
  else if (model.kind === 'not') step.items = [build(model.item, byId, byTrace, !reached, !inverted, slice)]
  else if (reached) {
    step.reads = readsOf(node, byTrace)
    const lhs = node.children?.[0]
    step.mismatch = mismatchOf(node, trace, lhs ? byTrace.get(spanKey(lhs.span)) : undefined)
  }
  return step
}

const undecided = (s: Status) => s === 'missing' || s === 'unknown' || s === 'error'

/** The items that decided a step's status (see the module's comment). */
export function decidingItems(step: Step): Step[] {
  const { status, items } = step
  if (step.kind === 'cond') return []
  if (step.kind === 'not') return items
  if (status === 'pruned') return []
  if (step.kind === 'and') {
    if (status === 'passed') return items
    if (status === 'failed') { const f = items.find((i) => i.status === 'failed'); return f ? [f] : [] }
  } else {
    if (status === 'passed') { const p = items.find((i) => i.status === 'passed'); return p ? [p] : [] }
    if (status === 'failed') return items.filter((i) => i.status !== 'pruned')
  }
  return items.filter((i) => undecided(i.status))
}

function mark(step: Step, on: boolean) {
  step.deciding = on
  const pick = on ? decidingItems(step) : []
  for (const i of step.items) mark(i, pick.includes(i))
}

/**
 * The rule as steps with their statuses and the deciding path marked: from the parse (its tree and tokens, which
 * say which and/or groups the source parenthesizes) and an evaluation's trace, the browser's or the one recorded
 * where the rule ran. With `source` (the rule the tree was parsed from), each step's text is the author's own.
 * Undefined without a tree.
 */
export function stepsOf(ast: AstNode | undefined, tokens: Token[] | undefined, trace: TraceNode | undefined, source?: string): Step | undefined {
  if (!ast) return undefined
  const nodes = flattenAST(ast)
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const map = source !== undefined ? offsetMap(source) : undefined
  const slice: Slice | undefined = map && source !== undefined ? (n) => source.slice(map.toUtf16(n.span.start), map.toUtf16(n.span.end)).trim() : undefined
  const root = build(fromAst(ast, parenthesized(nodes, tokens ?? [])), byId, traceBySpan(trace), false, false, slice)
  if (trace) mark(root, true)
  return root
}

/** The conditions on the deciding path, in the rule's order: the "why". */
export function whyOf(root: Step | undefined): Step[] {
  if (!root) return []
  const out: Step[] = []
  const walk = (s: Step) => {
    if (!s.deciding) return
    if (s.kind === 'cond') out.push(s)
    else s.items.forEach(walk)
  }
  walk(root)
  return out
}

/** Every step, depth first. */
export function allSteps(root: Step | undefined): Step[] {
  if (!root) return []
  const out: Step[] = []
  const walk = (s: Step) => { out.push(s); s.items.forEach(walk) }
  walk(root)
  return out
}

/** Every field the rule read across its conditions, with the record's values (a field read twice is listed once). */
export function readsAll(root: Step | undefined): Read[] {
  const out: Read[] = []
  for (const s of allSteps(root)) for (const r of s.reads) if (!out.some((o) => o.path === r.path)) out.push(r)
  return out
}

/** A value as a person reads it in a line: text quoted, the rest as JSON. */
export const shownValue = (v: unknown) => (v === undefined ? '' : JSON.stringify(v))
