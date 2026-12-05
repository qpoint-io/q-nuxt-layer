/**
 * useCommands — the command palette's registry (design c177).
 *
 * One registry per app. A page registers the commands it offers while it is on
 * screen and listens for them; the palette (UxCommandPalette, mounted once)
 * lists every registered command and, when one runs, calls `trigger(text)`,
 * which every listener hears. A command is `{ text, shortcut? }` and is named
 * by its text.
 *
 *   const { register, onCommand } = useCommands()
 *   register(() => [{ text: shown.value ? 'Hide Fidelity Slider' : 'Show Fidelity Slider' }])
 *   onCommand((text) => { if (text.endsWith('Fidelity Slider')) shown.value = !shown.value })
 *
 * In a template, `<UxCommand text="…" @command-triggered="…" />` does the same
 * for one command.
 *
 * Module-level state, as useStickyBand keeps its band. Inside a component,
 * register() and onCommand() act on mount and undo on unmount, so a server
 * render never touches the registry; outside one they act at once.
 *
 * Beside it, the helpers the palette uses: matchCommand (the fuzzy matcher),
 * formatShortcut and matchShortcut (shortcut strings such as 'mod+shift+f').
 */
import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, shallowReactive, toValue } from 'vue'

export interface Command {
  /** What the palette shows, and the command's name: `commandTriggered` carries it. */
  text: string
  /** A shortcut such as 'mod+shift+f' (mod is ⌘ on a Mac, Ctrl elsewhere). Shown on the row; runs the command while the palette is closed. */
  shortcut?: string
}

type CommandListener = (text: string) => void

const sets = shallowReactive(new Map<symbol, () => Command[]>())
const listeners = new Set<CommandListener>()

const all = computed<Command[]>(() => {
  const seen = new Set<string>()
  const out: Command[] = []
  for (const get of sets.values()) {
    for (const c of get() ?? []) {
      if (!c?.text || seen.has(c.text)) continue
      seen.add(c.text)
      out.push(c)
    }
  }
  return out
})

/** Run `on` now, or on mount when called in a component's setup; undo on unmount. Returns the undo. */
function whileMounted(on: () => void, off: () => void) {
  if (getCurrentInstance()) {
    onMounted(on)
    onBeforeUnmount(off)
  } else {
    on()
  }
  return off
}

export function useCommands(): {
  commands: ComputedRef<Command[]>
  register: (list: MaybeRefOrGetter<Command[]>) => () => void
  onCommand: (fn: CommandListener) => () => void
  trigger: (text: string) => void
} {
  function register(list: MaybeRefOrGetter<Command[]>) {
    const id = Symbol('commands')
    return whileMounted(
      () => { sets.set(id, () => toValue(list) ?? []) },
      () => { sets.delete(id) },
    )
  }

  function onCommand(fn: CommandListener) {
    return whileMounted(
      () => { listeners.add(fn) },
      () => { listeners.delete(fn) },
    )
  }

  function trigger(text: string) {
    for (const fn of [...listeners]) fn(text)
  }

  return { commands: all, register, onCommand, trigger }
}

// ── Matching ────────────────────────────────────────────────────────────────

export interface CommandMatch {
  /** Higher is better. 0 for an empty query. */
  score: number
  /** The matched spans of the text, [start, end) each, in order. */
  ranges: [number, number][]
}

const isWordStart = (t: string, i: number) => i === 0 || /[\s\-_/:.(]/.test(t[i - 1]!) || (/[a-z]/.test(t[i - 1]!) && /[A-Z]/.test(t[i]!))

function merge(ranges: [number, number][]) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  for (const r of sorted) {
    const last = out[out.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else out.push([r[0], r[1]])
  }
  return out
}

/** The letters of `q` in order in `t`, preferring word starts; the spans, or null. */
function subsequence(q: string, t: string, lower: string): [number, number][] | null {
  const ranges: [number, number][] = []
  let from = 0
  for (const ch of q) {
    if (/\s/.test(ch)) continue
    // the next word start that is this letter, else the next of this letter
    let at = -1
    for (let i = from; i < lower.length; i++) {
      if (lower[i] === ch && isWordStart(t, i)) { at = i; break }
    }
    const plain = lower.indexOf(ch, from)
    if (plain === -1) return null
    // take the word start only if no plain match continues the current run
    const last = ranges[ranges.length - 1]
    if (at === -1 || (last && plain === last[1])) at = plain
    if (last && at === last[1]) last[1] = at + 1
    else ranges.push([at, at + 1])
    from = at + 1
  }
  return ranges
}

/**
 * Does `query` match `text`, and how well? Case-insensitive. In order of rank:
 * the whole query as a run at a word start; as a run anywhere; every word of
 * the query found as a run; the letters in order, word starts preferred.
 */
export function matchCommand(query: string, text: string): CommandMatch | null {
  const q = query.trim().toLowerCase()
  if (!q) return { score: 0, ranges: [] }
  const lower = text.toLowerCase()

  // 1–2: the whole query as one run
  let best = -1
  for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, i + 1)) {
    if (isWordStart(text, i)) { best = i; break }
    if (best === -1) best = i
  }
  if (best !== -1) {
    const tier = isWordStart(text, best) ? 4000 : 3000
    return { score: tier - best, ranges: [[best, best + q.length]] }
  }

  // 3: every word as a run, in any order
  const words = q.split(/\s+/).filter(Boolean)
  if (words.length > 1) {
    const ranges: [number, number][] = []
    let ok = true
    let starts = 0
    for (const w of words) {
      let at = -1
      for (let i = lower.indexOf(w); i !== -1; i = lower.indexOf(w, i + 1)) {
        if (isWordStart(text, i)) { at = i; break }
        if (at === -1) at = i
      }
      if (at === -1) { ok = false; break }
      if (isWordStart(text, at)) starts++
      ranges.push([at, at + w.length])
    }
    if (ok) return { score: 2000 + starts * 10 - ranges[0]![0], ranges: merge(ranges) }
  }

  // 4: the letters in order
  const ranges = subsequence(q, text, lower)
  if (!ranges) return null
  const starts = ranges.filter(([s]) => isWordStart(text, s)).length
  const spread = ranges[ranges.length - 1]![1] - ranges[0]![0]
  return { score: 1000 + starts * 20 - ranges.length * 5 - spread, ranges }
}

// ── Shortcuts ───────────────────────────────────────────────────────────────

/** Is this a Mac (or an iPad), where `mod` is ⌘? Server renders assume yes. */
export function isMacPlatform() {
  if (typeof navigator === 'undefined') return true
  const p = (navigator as any).userAgentData?.platform ?? navigator.platform ?? ''
  return /mac|iphone|ipad|ipod/i.test(p)
}

interface ParsedShortcut { meta: boolean, ctrl: boolean, alt: boolean, shift: boolean, key: string }

function parseShortcut(shortcut: string, mac: boolean): ParsedShortcut | null {
  const parts = shortcut.toLowerCase().split('+').map((p) => p.trim())
  // 'mod++' or 'shift+plus': a '+' key
  const keyPart = parts[parts.length - 1] === '' ? '+' : parts.pop()!
  if (keyPart === '+') parts.splice(-2)
  const out: ParsedShortcut = { meta: false, ctrl: false, alt: false, shift: false, key: keyPart === 'plus' ? '+' : keyPart }
  for (const m of parts) {
    if (m === 'mod') { if (mac) out.meta = true; else out.ctrl = true }
    else if (m === 'cmd' || m === 'meta' || m === 'command') out.meta = true
    else if (m === 'ctrl' || m === 'control') out.ctrl = true
    else if (m === 'alt' || m === 'option' || m === 'opt') out.alt = true
    else if (m === 'shift') out.shift = true
    else if (m) return null
  }
  return out.key ? out : null
}

const KEY_GLYPHS: Record<string, [mac: string, other: string]> = {
  arrowup: ['↑', '↑'],
  arrowdown: ['↓', '↓'],
  arrowleft: ['←', '←'],
  arrowright: ['→', '→'],
  enter: ['↵', 'Enter'],
  escape: ['Esc', 'Esc'],
  esc: ['Esc', 'Esc'],
  backspace: ['⌫', 'Backspace'],
  delete: ['⌦', 'Del'],
  tab: ['⇥', 'Tab'],
  space: ['Space', 'Space'],
}

/** The keys to draw for a shortcut: ['⌘', '⇧', 'F'] on a Mac, ['Ctrl', 'Shift', 'F'] elsewhere. */
export function formatShortcut(shortcut: string, mac = isMacPlatform()): string[] {
  const s = parseShortcut(shortcut, mac)
  if (!s) return [shortcut]
  const keys: string[] = []
  if (mac) {
    if (s.ctrl) keys.push('⌃')
    if (s.alt) keys.push('⌥')
    if (s.shift) keys.push('⇧')
    if (s.meta) keys.push('⌘')
  } else {
    if (s.ctrl) keys.push('Ctrl')
    if (s.meta) keys.push('Win')
    if (s.alt) keys.push('Alt')
    if (s.shift) keys.push('Shift')
  }
  const glyph = KEY_GLYPHS[s.key]
  keys.push(glyph ? glyph[mac ? 0 : 1] : s.key.length === 1 ? s.key.toUpperCase() : s.key[0]!.toUpperCase() + s.key.slice(1))
  return keys
}

/** Does this key event press the shortcut? Letters and digits match by physical key, so ⌥ and ⇧ don't change them. */
export function matchShortcut(e: KeyboardEvent, shortcut: string, mac = isMacPlatform()): boolean {
  const s = parseShortcut(shortcut, mac)
  if (!s) return false
  if (e.metaKey !== s.meta || e.ctrlKey !== s.ctrl || e.altKey !== s.alt || e.shiftKey !== s.shift) return false
  if (/^[a-z]$/.test(s.key)) return e.code === `Key${s.key.toUpperCase()}`
  if (/^[0-9]$/.test(s.key)) return e.code === `Digit${s.key}`
  const key = (e.key ?? '').toLowerCase()
  return key === s.key || (s.key === 'esc' && key === 'escape') || (s.key === 'space' && key === ' ')
}
