// c165 Phase 1 (2026-11-23): the paint for a rule, in the design system's colours.
//
// highlight.ts (Kamal's, unchanged) returns segments with the demo's classes (`text-tok-kw`, …). This maps
// them to the palette UxCodeBlock already uses for code in both themes (keywords primary, strings and
// patterns leaf, numbers and constants signal-info, comments subtle), so a rule reads like the rest of the
// site's code. RuleText, RuleEditor and the builder's value cells all paint through here.
import type { Token } from './engine'
import { lexJson, lexRule, ruleSegments, type Segment } from './highlight'
import { offsetMap } from './source-map'

const TOK: Record<string, string> = {
  'text-tok-comment': 'text-content-subtle',
  'text-tok-kw': 'text-primary',
  'text-tok-op': 'text-primary',
  'text-tok-str': 'text-leaf-600 dark:text-leaf-300',
  'text-tok-regex': 'text-leaf-600 dark:text-leaf-300',
  'text-tok-num': 'text-signal-info',
  'text-tok-const': 'text-signal-info',
  'text-tok-id': 'text-content',
  'text-tok-pun': 'text-content-muted',
  'font-medium': 'font-med',
}

const ours = (cls: string) => cls.split(/\s+/).map((c) => TOK[c] ?? c).join(' ')
const map = (segs: Segment[]) => segs.map((s) => ({ ...s, className: ours(s.className) }))

/** Segments for a rule: from the engine's tokens when it parsed, else the fallback lexer's best guess. */
export function paintRule(source: string, tokens?: Token[]): Segment[] {
  if (tokens?.length) return map(ruleSegments(source, tokens, offsetMap(source).toUtf16))
  return map(lexRule(source))
}

export const paintJson = (source: string): Segment[] => map(lexJson(source))

/** The text cut into painted pieces, for a template to v-for over. */
export function pieces(source: string, segments: Segment[]): { text: string; className?: string }[] {
  const out: { text: string; className?: string }[] = []
  let pos = 0
  for (const seg of segments) {
    if (seg.start < pos) continue
    if (seg.start > pos) out.push({ text: source.slice(pos, seg.start) })
    out.push({ text: source.slice(seg.start, seg.end), className: seg.className })
    pos = seg.end
  }
  if (pos < source.length) out.push({ text: source.slice(pos) })
  return out
}

export type { Segment }

/** A range drawn under the text: a step's status tint, the selected node. */
export type Mark = { start: number; end: number; className: string; title?: string }

/**
 * The text cut at every segment and mark edge, each piece with its paint and the marks over it (innermost
 * last). Marks may nest (a condition inside its group); segments never overlap.
 */
export function layered(source: string, segments: Segment[], marks: Mark[] = []): { text: string; className: string; title?: string }[] {
  const cuts = new Set<number>([0, source.length])
  for (const s of segments) { cuts.add(s.start); cuts.add(s.end) }
  for (const m of marks) { cuts.add(Math.max(0, m.start)); cuts.add(Math.min(source.length, m.end)) }
  const at = [...cuts].filter((n) => n >= 0 && n <= source.length).sort((a, b) => a - b)
  const out: { text: string; className: string; title?: string }[] = []
  for (let i = 0; i < at.length - 1; i++) {
    const a = at[i]!
    const b = at[i + 1]!
    if (a === b) continue
    const seg = segments.find((s) => s.start <= a && s.end >= b)
    const over = marks.filter((m) => m.start <= a && m.end >= b).sort((x, y) => (y.end - y.start) - (x.end - x.start))
    out.push({ text: source.slice(a, b), className: [seg?.className, ...over.map((m) => m.className)].filter(Boolean).join(' '), title: over.at(-1)?.title })
  }
  return out
}
