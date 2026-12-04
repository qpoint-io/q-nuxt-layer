// c165 Phase 2 (2026-11-23): the global filter as a rule (analysis §6; calls C6–C9).
//
// The filter's value is one rule (C6). A page's rows become records, the engine evaluates the rule against
// each (plan §3 rule 2: the UI never matches a row itself), and the bar is told how many rows were shown,
// how many weren't, and how many couldn't be checked and why: "12 rows couldn't be checked: no model" (C7).
// The time window stays outside the rule (C9): the page bounds its rows by it before they get here.
//
// Old links still read (C6): `?team=Data&provider.neq=OpenAI` (qdash's lib/filter-query.ts grammar: `key`
// for eq, `key.<op>` otherwise) becomes `team == "Data" and (provider ?? "") != "OpenAI"`, written so a row
// without the field keeps today's answer to "is not" (C7). `starts_with`, `ends_with` and `contains` become
// rulekit's own forms. One difference stays: today's matcher ignores case, rulekit's `==` doesn't (ask K8).
import type { Engine, Status } from './engine'
import { printItems, type Chip, type ChipItem } from './chips'
import { literalFor } from './operators'

export interface RowVerdict {
  status: Status
  /** the fields this row lacked, when it couldn't be checked */
  missing?: string[]
  error?: string
}

export interface FilterSummary {
  total: number
  shown: number
  hidden: number
  /** couldn't be checked: a field the rule needs is missing */
  unknown: number
  /** the missing fields, with how many rows lacked each */
  missing: { field: string; rows: number }[]
  errors: number
}

/** Evaluate one rule over many records. An empty rule shows every row. */
export async function evaluateRows(engine: Engine, rule: string, records: Record<string, unknown>[]): Promise<{ ok: boolean; error?: string; verdicts: RowVerdict[] }> {
  if (!rule.trim()) return { ok: true, verdicts: records.map(() => ({ status: 'passed' })) }
  const parsed = await engine.parse(rule)
  if (!parsed.ok) return { ok: false, error: parsed.error, verdicts: [] }
  const verdicts: RowVerdict[] = []
  for (const r of records) {
    const res = await engine.evaluate(rule, r)
    const status = (res.status ?? 'error') as Status
    verdicts.push({ status, ...(res.missingFields?.length ? { missing: res.missingFields } : {}), ...(res.error ? { error: res.error } : {}) })
  }
  return { ok: true, verdicts }
}

export function summarize(verdicts: RowVerdict[]): FilterSummary {
  const missing = new Map<string, number>()
  let shown = 0
  let unknown = 0
  let errors = 0
  for (const v of verdicts) {
    if (v.status === 'passed') shown++
    else if (v.status === 'missing' || v.status === 'unknown') {
      unknown++
      for (const f of new Set(v.missing ?? [])) missing.set(f, (missing.get(f) ?? 0) + 1)
    } else if (v.status === 'error') errors++
  }
  return {
    total: verdicts.length,
    shown,
    hidden: verdicts.length - shown - unknown - errors,
    unknown,
    missing: [...missing].map(([field, rows]) => ({ field, rows })).sort((a, b) => b.rows - a.rows),
    errors,
  }
}

/** "12 rows couldn't be checked: no model" (or two fields: "no model or exit_code"). Empty when all could. */
export function unknownLine(s: FilterSummary, rowWord = 'row'): string {
  if (!s.unknown) return ''
  const fields = s.missing.slice(0, 2).map((m) => m.field)
  const more = s.missing.length > 2 ? ` and ${s.missing.length - 2} more` : ''
  return `${s.unknown} ${rowWord}${s.unknown === 1 ? '' : 's'} couldn't be checked: no ${fields.join(' or ')}${more}`
}

// ── old links (qdash's grammar) ──

type Query = Record<string, unknown>
const first = (v: unknown): string | undefined => {
  const x = Array.isArray(v) ? v[0] : v
  return x == null || x === '' ? undefined : String(x)
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/**
 * The old `key=value` / `key.<op>=value` params for the page's keys, as one rule, in key order. A bare key
 * wins over its suffixed forms, as parseFilterValue does. `types` gives a key's type, so `cost=5` is a number.
 * `starts_with`, `ends_with` and `contains` are written as case-blind patterns (`key matches /^x/i`): on a list
 * a pattern passes when any element's text does, as qdash's matchesAny did, where rulekit's `contains` on a list
 * means "has the element" and its `starts_with` takes no list; and the old grammar ignored case (design c165,
 * the qdash port). `key=value` and `.neq` stay chips, compared exactly unless the host says otherwise (K8).
 */
export function ruleFromQuery(query: Query, keys: string[], types: Record<string, 'text' | 'number' | 'flag'> = {}): string {
  const items: ChipItem[] = []
  for (const key of keys) {
    const lit = (v: string) => literalFor(v, types[key] ?? 'text')
    const eq = first(query[key])
    if (eq) { items.push({ kind: 'chip', chip: { field: key, negated: false, values: [eq], raws: [lit(eq)] } }); continue }
    const neq = first(query[`${key}.neq`])
    if (neq) { items.push({ kind: 'chip', chip: { field: key, negated: true, values: [neq], raws: [lit(neq)], orEmpty: true } }); continue }
    const sw = first(query[`${key}.starts_with`])
    if (sw) { items.push({ kind: 'text', text: `${key} matches /^${escapeRe(sw)}/i` }); continue }
    const ew = first(query[`${key}.ends_with`])
    if (ew) { items.push({ kind: 'text', text: `${key} matches /${escapeRe(ew)}$/i` }); continue }
    const ct = first(query[`${key}.contains`])
    if (ct) items.push({ kind: 'text', text: `${key} matches /${escapeRe(ct)}/i` })
  }
  return printItems(items)
}

/** The old params a page would read, for every key (so a new link can drop them). */
export const oldParamsFor = (key: string) => [key, `${key}.neq`, `${key}.starts_with`, `${key}.ends_with`, `${key}.contains`]

export type { Chip }
