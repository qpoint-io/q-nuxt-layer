// c165 Phase 1 (2026-11-23): a rule against its context, before there is any record (analysis §5, the logic
// file it calls `check`; renamed `lint` here because Rule Check (C3) took the word — a builder's choice for
// review stop 1). "Rules that can never fire" (analysis §7): a field the catalog doesn't have, a field this
// kind of record never carries, a value of the wrong type ("text compared with numbers", analysis §3), and
// what the host's engine can't run (its limits: no or, four conditions, these operators).
//
// Each issue names the AST node it is on, so the builder marks that condition and the editor that span.
// Nothing here evaluates: the engine decides (plan §3 rule 2); this only reads the tree and the catalog.
import type { AstNode } from './engine'
import { flattenAST } from './engine'
import type { FieldType, RuleContext, RuleField } from './context'
import { literalKind, operatorOf } from './operators'
import { kindOf } from './words'

export type IssueCode = 'unknown-field' | 'not-carried' | 'type-mismatch' | 'operator-limit' | 'shape-limit' | 'unknown-function' | 'not-in-browser'

export interface Issue {
  code: IssueCode
  /** the node it is on */
  id: string
  span: AstNode['span']
  message: string
  /** a warning can still run; an error can never match as written */
  level: 'error' | 'warning' | 'note'
}

/** The catalog entry a path resolves to: exact, or the nearest map/json/list ancestor that admits any key below it. */
export function resolveField(ctx: RuleContext, path: string): { field: RuleField; exact: boolean } | undefined {
  const clean = path.replace(/\[(\d+)\]/g, '.$1').replace(/\["([^"]+)"\]/g, '.$1')
  const exact = ctx.fields.find((f) => f.path === clean)
  if (exact) return { field: exact, exact: true }
  const parts = clean.split('.')
  for (let i = parts.length - 1; i > 0; i--) {
    const f = ctx.fields.find((x) => x.path === parts.slice(0, i).join('.'))
    if (f && (f.type === 'map' || f.type === 'json' || f.type === 'list')) return { field: f, exact: false }
  }
  return undefined
}

const TYPE_WORD: Record<string, string> = { text: 'text', number: 'a number', flag: 'true or false', pattern: 'a pattern', ip: 'an address', list: 'a list', object: 'an object' }

/** Does a literal of `lit` kind compare sensibly with a field of `type`? */
function fits(type: FieldType, lit: ReturnType<typeof literalKind>, op: string): boolean {
  if (!lit || lit === 'other' || type === 'json') return true
  if (lit === 'list') return op === 'in' || op === 'not in' || type === 'list'
  if (op === 'matches' || op === 'not matches') return lit === 'pattern'
  if (type === 'text' || type === 'url') return lit === 'text' || lit === 'pattern'
  if (type === 'number') return lit === 'number'
  if (type === 'flag') return lit === 'flag'
  if (type === 'ip') return lit === 'ip' || lit === 'text'
  if (type === 'list') return true // an element of any type
  if (type === 'map') return lit === 'object'
  return true
}

export function lintRule(root: AstNode | undefined, ctx: RuleContext): Issue[] {
  if (!root) return []
  const out: Issue[] = []
  const at = (n: AstNode, code: IssueCode, level: Issue['level'], message: string) => out.push({ code, id: n.id, span: n.span, level, message })
  const kind = kindOf(root, ctx)?.kind
  const nodes = flattenAST(root)
  // paths inside a call's arguments are what it is shown (judge's [context.exec]): checked as fields too
  for (const n of nodes) {
    if (n.kind === 'path') {
      const path = n.path || n.text
      const hit = resolveField(ctx, path)
      if (!hit) {
        if (ctx.fields.length) at(n, 'unknown-field', 'warning', `${path} isn't in the ${ctx.label}'s fields; a record that lacks it makes the rule can't-tell.`)
        continue
      }
      if (kind && hit.field.kinds && !hit.field.kinds.includes(kind)) {
        at(n, 'not-carried', 'error', `A ${kind} never carries ${path}, so this condition can never be decided.`)
      }
    }
    if (n.kind === 'call') {
      const fn = ctx.functions.find((f) => f.name === n.raw)
      if (!fn) at(n, 'unknown-function', 'error', `${n.raw}() isn't a function the ${ctx.label} has.`)
      else if (!fn.inBrowser) at(n, 'not-in-browser', 'note', `${n.raw}() runs where the rule runs, not in this page: a record that reaches it comes back as couldn't check.${fn.cost ? ` ${fn.cost}` : ''}`)
    }
    if (n.kind === 'binary' && n.operator !== 'and' && n.operator !== 'or' && n.operator !== 'coalesce') {
      const op = operatorOf(n)
      const [lhs, rhs] = n.children ?? []
      if (op && ctx.limits.operators.length && !ctx.limits.operators.includes(op.op)) {
        at(n, 'operator-limit', 'error', `The ${ctx.label}'s engine doesn't run ${op.op}.`)
      }
      if (op && lhs?.kind === 'path') {
        const hit = resolveField(ctx, lhs.path || lhs.text)
        const lit = literalKind(rhs)
        if (hit?.exact && !fits(hit.field.type, lit, op.op)) {
          at(n, 'type-mismatch', 'error', `${lhs.path} is ${TYPE_WORD[hit.field.type] ?? hit.field.type}; this compares it with ${TYPE_WORD[lit ?? ''] ?? lit}, which never matches.`)
        }
      }
    }
  }
  // the host's shape limits: or, not, groups, how many conditions
  const L = ctx.limits
  const isCond = (n: AstNode) => n.kind === 'binary' && n.operator !== 'and' && n.operator !== 'or' && n.operator !== 'coalesce'
  // a condition inside another (a comparison on a ?? default) counts once
  const topLevel = nodes.filter((n) => isCond(n) && !nodes.some((p) => isCond(p) && n.id.startsWith(`${p.id}.`)))
  if (!L.or) nodes.filter((n) => n.kind === 'binary' && n.operator === 'or').forEach((n) => at(n, 'shape-limit', 'error', `The ${ctx.label}'s engine has no or.`))
  if (!L.not) nodes.filter((n) => (n.kind === 'unary' && n.operator === 'not') || (n.kind === 'binary' && n.negated)).forEach((n) => at(n, 'shape-limit', 'error', `The ${ctx.label}'s engine has no not.`))
  // the kind's guard sits beside the host's conditions (a control's signal is not one of its four clauses)
  const counted = topLevel.length - (kind ? 1 : 0)
  if (L.maxConditions && counted > L.maxConditions) at(root, 'shape-limit', 'error', `The ${ctx.label} takes at most ${L.maxConditions} conditions; this has ${counted}.`)
  return out
}

/** Issues by node id, worst first. */
export function issuesById(issues: Issue[]): Map<string, Issue[]> {
  const rank = { error: 0, warning: 1, note: 2 }
  const m = new Map<string, Issue[]>()
  for (const i of issues) m.set(i.id, [...(m.get(i.id) ?? []), i].sort((a, b) => rank[a.level] - rank[b.level]))
  return m
}
