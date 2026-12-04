// c165 Phase 1 (2026-11-23): the rule's simple form, for the filter bar (analysis §6; call C6).
//
// A rule is chip-shaped when it is a flat `and` of conditions `field == value`, `field != value`,
// `field in [values]` or `field not in [values]`, with literal values. Each such condition is a chip;
// several values under one key are one chip (`provider in ["OpenAI", "Anthropic"]`), which today's
// filter model cannot hold. Whatever else the rule says is kept as text, one item per top-level
// condition, and RuleChips draws it as one chip carrying its own text: a rule too rich for chips is
// shown, never dropped (plan §1 idea 2).
//
// chipsOf reads a parsed rule; printChips writes one. The two are inverse on chip-shaped rules, which
// design's scripts/c165-rulekit-check.mts checks for every sample.
import type { AstNode } from './engine'
import type { RuleContext } from './context'
import { fieldAt } from './context'
import { literalFor, literalValue } from './operators'

export type ChipOp = '==' | '!=' | 'in' | 'not in'

export interface Chip {
  /** the AST node it came from (absent for a chip added in the bar) */
  id?: string
  field: string
  /** is, or is not: one value or several */
  negated: boolean
  values: string[]
  /** each value's literal as the rule wrote it, so printing keeps its type (`"1.2"` stays text); a value added in the bar has none */
  raws?: (string | undefined)[]
  /** the field is read with an empty default, `(model ?? "") != "x"`: a row without it passes "is not", as today's filter does (C7) */
  orEmpty?: boolean
}

/** How a filter prints its chips. `missingPasses` writes every "is not" with the empty default (c165 C7). */
export interface ChipPrint { missingPasses?: boolean }

/** One top-level condition, in the rule's order: a chip, or its own text. */
export type ChipItem = { kind: 'chip'; chip: Chip } | { kind: 'text'; text: string }

export interface ChipView {
  /** every top-level condition in order, so printing keeps the rule as written */
  items: ChipItem[]
  chips: Chip[]
  /** the conditions that aren't chip-shaped, as their own text */
  rest: string[]
  /** empty: no rule; chips: only chips; mixed: chips and rest; text: nothing chip-shaped at the top */
  shape: 'empty' | 'chips' | 'mixed' | 'text'
}

/** A top-level and, flattened; anything else is one item. Groups the source parenthesizes stay whole. */
function andItems(root: AstNode, grouped?: Set<string>): AstNode[] {
  if (root.kind === 'binary' && root.operator === 'and' && !grouped?.has(root.id) ) {
    return (root.children ?? []).flatMap((c) => (c.kind === 'binary' && c.operator === 'and' && !grouped?.has(c.id) ? andItems(c, grouped) : [c]))
  }
  return [root]
}

/** The field a chip compares: a path, or a path with an empty default (`model ?? ""`). */
function chipField(lhs: AstNode): { field: string; orEmpty: boolean } | undefined {
  if (lhs.kind === 'path') return { field: lhs.path || lhs.text, orEmpty: false }
  const [p, d] = lhs.children ?? []
  if (lhs.kind === 'binary' && lhs.operator === 'coalesce' && p?.kind === 'path' && literalValue(d) === '') return { field: p.path || p.text, orEmpty: true }
  return undefined
}

/** One condition as a chip, or undefined when it isn't chip-shaped. */
export function chipOf(node: AstNode): Chip | undefined {
  const [lhs, rhs] = node.children ?? []
  if (node.kind !== 'binary' || !lhs || !rhs) return undefined
  const cf = chipField(lhs)
  if (!cf) return undefined
  const { field, orEmpty } = cf
  if (node.operator === 'eq' || node.operator === 'ne') {
    const v = literalValue(rhs)
    return v === undefined ? undefined : { id: node.id, field, negated: node.operator === 'ne', values: [v], raws: [rhs.raw], ...(orEmpty ? { orEmpty } : {}) }
  }
  if (node.operator === 'in' && rhs.kind === 'array') {
    const values = (rhs.children ?? []).map(literalValue)
    if (!values.length || values.some((v) => v === undefined)) return undefined
    return { id: node.id, field, negated: !!node.negated, values: values as string[], raws: (rhs.children ?? []).map((c) => c.raw), ...(orEmpty ? { orEmpty } : {}) }
  }
  return undefined
}

export function chipsOf(root: AstNode | undefined, grouped?: Set<string>): ChipView {
  if (!root) return { items: [], chips: [], rest: [], shape: 'empty' }
  const items: ChipItem[] = andItems(root, grouped).map((node) => {
    const chip = chipOf(node)
    return chip ? { kind: 'chip', chip } : { kind: 'text', text: node.text }
  })
  const chips = items.flatMap((i) => (i.kind === 'chip' ? [i.chip] : []))
  const rest = items.flatMap((i) => (i.kind === 'text' ? [i.text] : []))
  return { items, chips, rest, shape: !chips.length ? 'text' : rest.length ? 'mixed' : 'chips' }
}

/** One chip as rule text, its values written for the field's type when the context knows it. */
export function printChip(chip: Chip, ctx?: RuleContext, how: ChipPrint = {}): string {
  // a value the rule wrote keeps its literal; a new one is written for the field's type, as text when unknown
  const type = ctx ? fieldAt(ctx, chip.field)?.type : undefined
  const lit = (v: string, i: number) => chip.raws?.[i] ?? literalFor(v, type ?? 'text')
  // C7: an "is not" on a filter keeps today's behavior, a row without the field passes, by reading it with an empty default
  const f = chip.orEmpty || (chip.negated && how.missingPasses) ? `(${chip.field} ?? "")` : chip.field
  if (chip.values.length === 1) return `${f} ${chip.negated ? '!=' : '=='} ${lit(chip.values[0]!, 0)}`
  return `${f} ${chip.negated ? 'not in' : 'in'} [${chip.values.map(lit).join(', ')}]`
}

const wrap = (t: string) => (/\b(or)\b|\|\|/i.test(t) && !/^\(.*\)$/s.test(t.trim()) ? `(${t})` : t)

/** The items as one rule, in their order, joined by and. An or inside a text item keeps its parentheses. A chip with no values drops out. */
export function printItems(items: ChipItem[], ctx?: RuleContext, how: ChipPrint = {}): string {
  return items
    .filter((i) => i.kind === 'text' || i.chip.values.length)
    .map((i) => (i.kind === 'chip' ? printChip(i.chip, ctx, how) : wrap(i.text)))
    .join(' and ')
}

/** The items without the chips on one field: what a rail counts against ("every filter but this one"). */
export const withoutField = (items: ChipItem[], field: string): ChipItem[] => items.filter((i) => i.kind !== 'chip' || i.chip.field !== field)

/** Chips, then the rest, as one rule (for a bar that builds a rule from nothing). */
export function printChips(chips: Chip[], rest: string[] = [], ctx?: RuleContext, how: ChipPrint = {}): string {
  return printItems([...chips.map((chip): ChipItem => ({ kind: 'chip', chip })), ...rest.map((text): ChipItem => ({ kind: 'text', text }))], ctx, how)
}
