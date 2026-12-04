// c165 Phase 1 (2026-11-23): how each of the engine's six statuses looks, kit-wide (plan §3 rule 4: unknown,
// error, pruned and a type mismatch are each drawn as themselves). The word is never here: it comes from
// the host's context (rule 5). A match is grape, the system's own colour for "this is the thing"; a fail is
// quiet grey, since on a filter or a policy a fail is the usual case; can't-tell is orange and an error rose,
// so the two reasons a rule didn't decide never look like an honest fail; pruned is dimmed and dashed.
import type { Status } from './engine'

export type MarkShape = 'fill' | 'ring' | 'dash' | 'triangle' | 'minus' | 'question'

export const STATUS_LOOK: Record<Status, { mark: MarkShape; text: string; tint: string; pill: 'grape' | 'grey' | 'warn' | 'leaf' }> = {
  passed: { mark: 'fill', text: 'text-grape-600 dark:text-grape-300', tint: 'bg-grape-500/15', pill: 'grape' },
  failed: { mark: 'ring', text: 'text-content-muted', tint: 'bg-grey-500/10', pill: 'grey' },
  missing: { mark: 'dash', text: 'text-orange-600 dark:text-orange-300', tint: 'bg-orange-500/15', pill: 'grey' },
  error: { mark: 'triangle', text: 'text-rose-600 dark:text-rose-400', tint: 'bg-rose-500/15', pill: 'warn' },
  pruned: { mark: 'minus', text: 'text-content-subtle', tint: 'opacity-60', pill: 'grey' },
  unknown: { mark: 'question', text: 'text-orange-600 dark:text-orange-300', tint: 'bg-orange-500/10', pill: 'grey' },
}
