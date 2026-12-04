// c165 Phase 1 (2026-11-23): a rule in plain words, by template from the tree (call C14: no model).
//
// "the destination port is 5432, 6379 or 27017, and the environment is not dev" (analysis §3, Enhance).
// The sentence is returned as parts so RuleSentence can draw a field as a field and a value as a value;
// `text` joins them. A field reads as its `noun` when the context gives one, and as its path otherwise.
// When a rule starts with its context's kind guard (`event.type == "exec"`), the kind leads the sentence
// in its own words: "A command, where exec.program is gh."
//
// What the templates can't say well (a function call, an object, a comment) is said as its own text, in
// a code part, never dropped. A call that costs a model (judge) is named as such.
import type { AstNode } from './engine'
import type { RuleContext } from './context'
import { fieldAt } from './context'
import { literalValue, operatorOf } from './operators'

export type Part = { t: 'text' | 'field' | 'value' | 'code'; s: string }

const T = (s: string): Part => ({ t: 'text', s })
const isJoin = (n: AstNode, op: 'and' | 'or') => n.kind === 'binary' && n.operator === op

/** The items of a chain of one operator, flattened (a and b and c). */
function chain(node: AstNode, op: 'and' | 'or'): AstNode[] {
  return (node.children ?? []).flatMap((c) => (isJoin(c, op) ? chain(c, op) : [c]))
}

/** "a, b and c" from phrases. */
function list(items: Part[][], word: 'and' | 'or' | 'nor'): Part[] {
  if (items.length === 1) return items[0]!
  const out: Part[] = []
  items.forEach((p, i) => {
    if (i > 0) out.push(T(i === items.length - 1 ? ` ${word} ` : ', '))
    out.push(...p)
  })
  return out
}

function valueParts(node: AstNode): Part[] {
  if (node.kind === 'array') {
    const items = (node.children ?? []).map((c) => valueParts(c))
    return list(items, 'or')
  }
  const v = literalValue(node)
  if (v !== undefined) return [{ t: 'value', s: v }]
  if (node.kind === 'path') return fieldParts(node.path || node.text)
  if (node.kind === 'literal' && node.raw?.startsWith('/')) return [T('the pattern '), { t: 'code', s: node.raw }]
  return [{ t: 'code', s: node.text }]
}

let CTX: RuleContext | undefined

function fieldParts(path: string): Part[] {
  const f = CTX ? fieldAt(CTX, path) : undefined
  return f?.noun ? [T(f.noun)] : [{ t: 'field', s: path }]
}

function operandParts(node: AstNode): Part[] {
  if (node.kind === 'path') return fieldParts(node.path || node.text)
  if (node.kind === 'binary' && node.operator === 'coalesce') {
    const [a, b] = node.children ?? []
    // `model ?? ""` is the filter's way of letting a row without the field pass "is not" (C7): say just the field
    if (a?.kind === 'path' && literalValue(b) === '') return operandParts(a)
    return [...operandParts(a!), T(' (or '), ...valueParts(b!), T(' when it is missing)')]
  }
  if (node.kind === 'call') {
    const fn = CTX?.functions.find((f) => f.name === node.raw)
    if (fn?.phrase) {
      // the function says itself: each {param} is that argument, a quoted question or a field list
      const args = node.children ?? []
      const out: Part[] = []
      let rest = fn.phrase
      for (const m of fn.phrase.matchAll(/\{(\w+)\}/g)) {
        const i = fn.params.findIndex((p) => p.name === m[1])
        const [before, after] = rest.split(m[0], 2) as [string, string]
        out.push(T(before))
        const arg = args[i]
        const v = arg ? literalValue(arg) : undefined
        out.push(...(v !== undefined ? [{ t: 'value' as const, s: `“${v}”` }] : arg ? valueParts(arg) : [T('…')]))
        rest = after
      }
      out.push(T(rest))
      return out
    }
    return [{ t: 'code', s: node.text }]
  }
  return valueParts(node)
}

function comparison(node: AstNode, negate: boolean): Part[] | undefined {
  const op = operatorOf(node)
  const [lhs, rhs] = node.children ?? []
  if (!op || !lhs || !rhs) return undefined
  // a negation over a comparison flips its own words where there is a pair
  const FLIP: Record<string, string> = { '==': '!=', '!=': '==', in: 'not in', 'not in': 'in', contains: 'not contains', 'not contains': 'contains', matches: 'not matches', 'not matches': 'matches' }
  const used = negate && FLIP[op.op] ? FLIP[op.op]! : op.op
  const words: Record<string, string> = { '==': 'is', '!=': 'is not', in: 'is', 'not in': 'is not', contains: 'contains', 'not contains': 'doesn\'t contain', matches: 'matches', 'not matches': 'doesn\'t match', '>': 'is more than', '>=': 'is at least', '<': 'is less than', '<=': 'is at most' }
  const lead = negate && !FLIP[op.op] ? [T('it is not true that ')] : []
  // `in` over a range or a field (not a list) reads "is in"
  const verb = (used === 'in' || used === 'not in') && rhs.kind !== 'array' ? (used === 'in' ? 'is in' : 'is not in') : words[used]
  return [...lead, ...operandParts(lhs), T(` ${verb} `), ...valueParts(rhs)]
}

/** A group's own joins, under a not or not. */
const isGroup = (n: AstNode): boolean => isJoin(n, 'and') || isJoin(n, 'or') || (n.kind === 'unary' && n.operator === 'not' && !!n.children?.[0] && isGroup(n.children[0]))

/** "a; or b; or c": the items are clauses with their own commas. */
function semi(items: Part[][], word: 'and' | 'or' | 'nor'): Part[] {
  const out: Part[] = []
  items.forEach((p, i) => {
    if (i > 0) out.push(T(`; ${word} `))
    out.push(...p)
  })
  return out
}

function phrase(node: AstNode, negate = false): Part[] {
  if (isJoin(node, 'and') || isJoin(node, 'or')) {
    const op = node.operator as 'and' | 'or'
    const kids = chain(node, op)
    const items = kids.map((c) => phrase(c))
    // a group of groups reads as clauses, so each inner list keeps its own commas
    const join = kids.some(isGroup) ? semi : list
    if (negate) return op === 'or' ? [T('neither '), ...join(items, 'nor')] : [T('not all of: '), ...join(items, 'and')]
    return join(items, op)
  }
  if (node.kind === 'unary' && node.operator === 'not' && node.children?.[0]) return phrase(node.children[0], !negate)
  if (node.kind === 'binary') {
    const c = comparison(node, negate)
    if (c) return c
  }
  if (node.kind === 'path') return [...fieldParts(node.path || node.text), T(negate ? ' has no value' : ' has a value')]
  return [...(negate ? [T('not ')] : []), { t: 'code', s: node.text }]
}

/** The kind a rule starts with, when its first and-ed condition is the context's guard. */
export function kindOf(root: AstNode | undefined, ctx?: RuleContext): { kind: string; node: AstNode } | undefined {
  if (!root || !ctx?.kindField || !ctx.kinds) return undefined
  const first = isJoin(root, 'and') ? chain(root, 'and')[0] : root
  const [lhs, rhs] = first?.children ?? []
  if (first?.kind === 'binary' && first.operator === 'eq' && lhs?.kind === 'path' && (lhs.path || lhs.text) === ctx.kindField) {
    const v = literalValue(rhs)
    if (v && ctx.kinds.some((k) => k.id === v)) return { kind: v, node: first }
  }
  return undefined
}

/** The rule in plain words. */
export function sentence(root: AstNode | undefined, ctx?: RuleContext): Part[] {
  if (!root) return []
  CTX = ctx
  try {
    const k = kindOf(root, ctx)
    if (k) {
      const label = ctx!.kinds!.find((x) => x.id === k.kind)!.label
      const rest = isJoin(root, 'and') ? chain(root, 'and').filter((n) => n !== k.node) : []
      if (!rest.length) return [T(`${label}.`)]
      const body = (rest.some(isGroup) ? semi : list)(rest.map((n) => phrase(n)), 'and')
      return [T(`${label}, where `), ...body, T('.')]
    }
    const body = phrase(root)
    const first = body[0]
    if (first?.t === 'text') body[0] = T(first.s[0]!.toUpperCase() + first.s.slice(1))
    return [...body, T('.')]
  } finally {
    CTX = undefined
  }
}

export const sentenceText = (parts: Part[]) => parts.map((p) => p.s).join('')
