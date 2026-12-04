// c165 Phase 1 (2026-11-23): the comparison operators, in plain words, by the field types they fit.
//
// OPERATOR_GROUPS, partsOf, firstListItem and withOperator are Kamal's, from the playground's builder
// (../rulekit demo/src/components/rule-builder.tsx at e463bae), lifted out of the React file unchanged in
// behavior; `meaning` is restated in the kit's plain words (analysis §2: "each operator with its plain
// meaning"), and `fits` (which field types an operator is offered for) is new.
import type { AstNode } from './engine'
import type { FieldType, RuleContext } from './context'

export interface OperatorDef {
  /** the canonical spelling the kit writes */
  op: string
  /** every spelling rulekit accepts for it */
  spellings: string[]
  /** the engine's name for it in the AST (`eq`, `in` + negated, …) */
  ast: { operator: string; negated?: boolean }
  /** what it means, in a sentence: "is", "is one of" */
  meaning: string
  /** the playground's words, kept for the replicate-first */
  kamal: string
  /** the field types it is offered for */
  fits: (FieldType | 'any')[]
  /** whether the value side is a list */
  list?: boolean
}

export const OPERATORS: OperatorDef[] = [
  { op: '==', spellings: ['==', 'eq'], ast: { operator: 'eq' }, meaning: 'is', kamal: 'equals', fits: ['text', 'number', 'flag', 'list', 'map', 'json', 'ip', 'url'] },
  { op: '!=', spellings: ['!=', 'ne'], ast: { operator: 'ne' }, meaning: 'is not', kamal: 'not equal', fits: ['text', 'number', 'flag', 'list', 'map', 'json', 'ip', 'url'] },
  { op: 'in', spellings: ['in'], ast: { operator: 'in' }, meaning: 'is one of', kamal: 'in a list or CIDR', fits: ['text', 'number', 'ip', 'json'], list: true },
  { op: 'not in', spellings: ['not in'], ast: { operator: 'in', negated: true }, meaning: 'is none of', kamal: 'not in', fits: ['text', 'number', 'ip', 'json'], list: true },
  { op: 'contains', spellings: ['contains'], ast: { operator: 'contains' }, meaning: 'contains', kamal: 'has substring or item', fits: ['text', 'list', 'json', 'url'] },
  { op: 'not contains', spellings: ['not contains'], ast: { operator: 'contains', negated: true }, meaning: 'doesn\'t contain', kamal: 'lacks', fits: ['text', 'list', 'json', 'url'] },
  { op: 'matches', spellings: ['=~', 'matches'], ast: { operator: 'matches' }, meaning: 'matches the pattern', kamal: 'matches a regex', fits: ['text', 'json', 'url'] },
  { op: 'not matches', spellings: ['not matches', 'not =~'], ast: { operator: 'matches', negated: true }, meaning: 'doesn\'t match the pattern', kamal: 'doesn’t match', fits: ['text', 'json', 'url'] },
  { op: '>', spellings: ['>', 'gt'], ast: { operator: 'gt' }, meaning: 'is more than', kamal: 'greater than', fits: ['number', 'json'] },
  { op: '>=', spellings: ['>=', 'ge'], ast: { operator: 'ge' }, meaning: 'is at least', kamal: 'at least', fits: ['number', 'json'] },
  { op: '<', spellings: ['<', 'lt'], ast: { operator: 'lt' }, meaning: 'is less than', kamal: 'less than', fits: ['number', 'json'] },
  { op: '<=', spellings: ['<=', 'le'], ast: { operator: 'le' }, meaning: 'is at most', kamal: 'at most', fits: ['number', 'json'] },
]

const BY_SPELLING = new Map(OPERATORS.flatMap((o) => o.spellings.map((s) => [s, o] as const)))

/** The operator for any spelling (`ne`, `=~`, `not  in`), or undefined. */
export function operatorFor(spelling: string): OperatorDef | undefined {
  return BY_SPELLING.get(spelling.trim().toLowerCase().replace(/\s+/g, ' '))
}

/** The operator a binary AST node uses. */
export function operatorOf(node: AstNode): OperatorDef | undefined {
  return OPERATORS.find((o) => o.ast.operator === node.operator && !!o.ast.negated === !!node.negated)
}

/** The operators to offer for a field of `type`, narrowed by what the host's engine runs. */
export function operatorsFor(type: FieldType | undefined, ctx?: RuleContext): OperatorDef[] {
  const allowed = ctx?.limits.operators
  return OPERATORS.filter((o) => (!type || o.fits.includes(type) || o.fits.includes('any')) && (!allowed || allowed.includes(o.op)))
}

/** A condition split into the parts the row edits; undefined when it isn't `field op value`. `orEmpty`: the
 *  field is read with an empty default, `(model ?? "") != "x"` (the filter's C7), and is written back so. */
export type Parts = { field: string; op: string; value: string; orEmpty?: boolean }

/** Kamal's partsOf: keeps the spelling the rule uses (`ne` stays `ne`); also reads `(field ?? "")` as the field (c165 C7). */
export function partsOf(node: AstNode | undefined): Parts | undefined {
  const [lhs, rhs] = node?.children ?? []
  if (!node || node.kind !== 'binary' || node.operator === 'coalesce' || node.operator === 'and' || node.operator === 'or' || !lhs || !rhs)
    return undefined
  const op = node.raw?.toLowerCase().replace(/\s+/g, ' ') ?? '=='
  if (lhs.kind === 'path') return { field: lhs.path || lhs.text, op, value: rhs.text }
  const [p, d] = lhs.children ?? []
  if (lhs.kind === 'binary' && lhs.operator === 'coalesce' && p?.kind === 'path' && literalValue(d) === '') return { field: p.path || p.text, op, value: rhs.text, orEmpty: true }
  return undefined
}

/** The parts as condition text, the empty default kept when the field was read with one. */
export const partsText = (p: Parts) => `${p.orEmpty ? `(${p.field} ?? "")` : p.field} ${p.op} ${p.value}`

/** Kamal's firstListItem: the first item of a list literal, split only at top-level commas. */
export function firstListItem(list: string): string {
  const inner = list.slice(1, -1)
  let depth = 0
  let quote: string | undefined
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = undefined
    } else if (c === '"' || c === '\'' || c === '`') {
      quote = c
    } else if (c === '(' || c === '[' || c === '{') {
      depth++
    } else if (c === ')' || c === ']' || c === '}') {
      depth--
    } else if (c === ',' && depth === 0) {
      return inner.slice(0, i).trim()
    }
  }
  return inner.trim()
}

/** Every item of a list literal, split at top-level commas (firstListItem's walk, kept going). */
export function listItems(list: string): string[] {
  const inner = list.trim().replace(/^\[|\]$/g, '')
  const out: string[] = []
  let depth = 0
  let quote: string | undefined
  let from = 0
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = undefined
    } else if (c === '"' || c === '\'' || c === '`') quote = c
    else if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') depth--
    else if (c === ',' && depth === 0) { out.push(inner.slice(from, i).trim()); from = i + 1 }
  }
  const last = inner.slice(from).trim()
  if (last) out.push(last)
  return out.filter(Boolean)
}

/**
 * Kamal's withOperator: the condition `parts` with operator `op`, adapted so it means what was picked
 * rather than failing to parse. `not <op>` becomes `<op>` wrapped in a negation (only in, contains and
 * matches have a not form, and a negation shows in the builder); `in` with one value puts it in a list;
 * `matches` with a quoted string turns it into a pattern; a list only fits `in`, so other operators
 * compare against its first item.
 */
export function withOperator(parts: Parts, op: string): { text: string; negate: boolean } {
  let base = op.trim().toLowerCase().replace(/\s+/g, ' ')
  const negate = base.startsWith('not ')
  if (negate) base = base.slice(4)
  let value = parts.value.trim()
  const isList = value.startsWith('[')
  const isCidr = /^[0-9a-f:.]+\/\d+$/i.test(value)
  if (base === 'in' && !isList && !isCidr) value = `[${value}]`
  if ((base === '=~' || base === 'matches') && /^"(?:[^"\\]|\\.)*"$/.test(value)) {
    const literal = JSON.parse(value) as string
    value = `/${literal.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}/`
  }
  if (base !== 'in' && isList) {
    const first = firstListItem(value)
    if (first) value = first
  }
  return { text: `${parts.orEmpty ? `(${parts.field} ?? "")` : parts.field} ${base} ${value}`, negate }
}

/** A literal's text as a value: `"x"` → x, `22` → 22, `true` → true; undefined for anything else. */
export function literalValue(node: AstNode | undefined): string | undefined {
  if (!node || node.kind !== 'literal' || !node.raw) return undefined
  const raw = node.raw
  if (/^"(?:[^"\\]|\\.)*"$/.test(raw)) return JSON.parse(raw) as string
  if (/^'(?:[^'\\]|\\.)*'$/.test(raw)) return raw.slice(1, -1).replace(/\\'/g, '\'')
  if (/^-?(?:\d[\d_]*(?:\.\d+)?|0x[0-9a-f_]+|0o[0-7_]+|0b[01_]+)$/i.test(raw)) return raw
  if (raw === 'true' || raw === 'false') return raw
  return undefined
}

/** What kind of literal a node is, for the type check and the value input. */
export function literalKind(node: AstNode | undefined): 'text' | 'number' | 'flag' | 'pattern' | 'ip' | 'list' | 'object' | 'other' | undefined {
  if (!node) return undefined
  if (node.kind === 'array') return 'list'
  if (node.kind === 'object') return 'object'
  if (node.kind !== 'literal' || !node.raw) return 'other'
  const raw = node.raw
  if (/^["'`]/.test(raw)) return 'text'
  if (raw === 'true' || raw === 'false') return 'flag'
  if (raw.startsWith('/')) return 'pattern'
  if (/^\d{1,3}(\.\d{1,3}){3}(\/\d+)?$/.test(raw) || /^[0-9a-f:]+:[0-9a-f:]*(\/\d+)?$/i.test(raw)) return 'ip'
  if (/^-?(?:\d|0x|0o|0b)/i.test(raw)) return 'number'
  return 'other'
}

/** Write a value as a literal for a field of `type`: text quoted, numbers and flags bare when they read so. */
export function literalFor(value: string, type?: FieldType | 'any'): string {
  const v = value.trim()
  if ((type === 'number' || type === 'json' || type === 'any') && /^-?\d+(\.\d+)?$/.test(v)) return v
  if ((type === 'flag' || type === 'json' || type === 'any') && (v === 'true' || v === 'false')) return v
  if (type === 'ip' && /^[0-9a-f:.]+(\/\d+)?$/i.test(v)) return v
  return JSON.stringify(value)
}
