// c165 Phase 0 (2026-11-23): the engine's protocol, in the kit's terms.
//
// The types are Kamal's, from ../rulekit demo/src/lib/rulekit.ts at e463bae (rulekit v2), as they are:
// they describe the JSON the WASM bridge (demo/wasm/src/lib.rs) answers with. What changes is who
// holds the binary. The demo imports its WASM; the kit is handed a bridge by its consumer
// (plan §3 rule 6, call C2: "the layer carries no engine"), so `createEngine(load)` takes a loader
// and design's lab loader is its app/rulekit/bridge.ts. Moved here from the lab at the end of c165 Phase 1 (C1).
//
// The calls: parse, format, rewrite, remove (the bridge's deleteNode), evaluate (evalRule). Each takes
// and returns strings across the boundary; a thrown trap is a crash, reported and turned into a
// failed response the callers already handle, as the demo does.

export type Span = {
  start: number
  end: number
  startLine: number
  startColumn: number
  endLine: number
  endColumn: number
}

export type AstNode = {
  id: string
  kind: string
  text: string
  operator?: string
  negated?: boolean
  raw?: string
  path?: string
  span: Span
  /** Call nodes: names of the last `argNames.length` children, passed by name. */
  argNames?: string[]
  /** Object nodes: the decoded key of each child, aligned one-to-one with `children`. */
  keys?: string[]
  children?: AstNode[]
}

export type Token = {
  kind: string
  role: string
  raw: string
  span: Span
}

export type Diagnostic = {
  Code: string
  Message: string
  LeftType: string
  Operator: string
  RightType: string
}

/** The six statuses a step can have. The top-level result is never `pruned`. */
export type Status = 'passed' | 'failed' | 'missing' | 'error' | 'pruned' | 'unknown'
export const STATUSES: Status[] = ['passed', 'failed', 'missing', 'error', 'pruned', 'unknown']

export type TraceNode = {
  kind?: string
  expr?: string
  value?: unknown
  error?: string
  missingFields?: string[]
  diagnostics?: Diagnostic[]
  status: Status
  active?: boolean
  pruned?: boolean
  span?: Span
  children?: TraceNode[]
}

export type ParseResponse = {
  ok: boolean
  source?: string
  compact?: string
  multiline?: string
  ast?: AstNode
  tokens?: Token[]
  error?: string
}

export type SourceResponse = {
  ok: boolean
  source?: string
  ast?: AstNode
  error?: string
}

export type EvalResponse = {
  ok: boolean
  value?: unknown
  status?: Exclude<Status, 'pruned'>
  error?: string
  missingFields?: string[]
  trace?: TraceNode
  ast?: AstNode
}

export type NodeRef = Pick<AstNode, 'id'> & { start: number; end: number }

export type RewriteRequest = {
  target: NodeRef
  replacement: string
  kind?: 'node' | 'operator'
  mode?: 'source' | 'compact' | 'multiline'
}

/** The five calls the WASM bridge exports (wasm-bindgen's `--target web` module, initialised). */
export interface Bridge {
  parse(source: string): string
  format(source: string, mode: string): string
  rewrite(source: string, edit: string): string
  deleteNode(source: string, target: string): string
  evalRule(source: string, inputJSON: string): string
}

export interface Engine {
  /** Load the bridge (once; later calls share the first load). */
  load(): Promise<void>
  parse(source: string): Promise<ParseResponse>
  format(source: string, mode: 'compact' | 'multiline'): Promise<SourceResponse>
  rewrite(source: string, edit: RewriteRequest): Promise<ParseResponse>
  remove(source: string, target: NodeRef): Promise<ParseResponse>
  /** Evaluate against a record: an object, or its JSON text. */
  evaluate(source: string, input: unknown): Promise<EvalResponse>
  /** Subscribe to engine crashes (a Rust panic surfaces as a thrown wasm trap). */
  onCrash(listener: (message: string) => void): () => void
  /**
   * The same calls, synchronous, once the bridge has loaded (undefined before): for a filter that runs inside a
   * computed list (qdash's gf.matches). The bridge's calls are synchronous; only its loading isn't.
   */
  now(): SyncEngine | undefined
}

export interface SyncEngine {
  parse(source: string): ParseResponse
  evaluate(source: string, input: unknown): EvalResponse
}

export function createEngine(loadBridge: () => Promise<Bridge>): Engine {
  let loading: Promise<Bridge> | null = null
  let loaded: Bridge | null = null
  const bridge = () => (loading ??= loadBridge().then((b) => (loaded = b)).catch((err) => {
    loading = null // a failed load can be retried
    throw err
  }))
  const crashListeners = new Set<(message: string) => void>()

  /** Rulekit reports parse and evaluation problems inside its JSON; anything thrown is a crash. */
  async function call<T extends { ok: boolean; error?: string }>(run: (api: Bridge) => string): Promise<T> {
    let api: Bridge
    try {
      api = await bridge()
    } catch (err) {
      return { ok: false, error: `The rule engine didn't load: ${err instanceof Error ? err.message : String(err)}` } as T
    }
    try {
      return JSON.parse(run(api)) as T
    } catch (err) {
      const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
      crashListeners.forEach((listener) => listener(message))
      return { ok: false, error: `The rule engine crashed: ${message}` } as T
    }
  }

  /** a synchronous call, with the same crash handling */
  function callNow<T extends { ok: boolean; error?: string }>(api: Bridge, run: (api: Bridge) => string): T {
    try {
      return JSON.parse(run(api)) as T
    } catch (err) {
      const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
      crashListeners.forEach((listener) => listener(message))
      return { ok: false, error: `The rule engine crashed: ${message}` } as T
    }
  }

  return {
    load: async () => { await bridge() },
    now: () => {
      const api = loaded
      if (!api) return undefined
      return {
        parse: (source) => callNow(api, (a) => a.parse(source)),
        evaluate: (source, input) => callNow(api, (a) => a.evalRule(source, typeof input === 'string' ? input : JSON.stringify(input))),
      }
    },
    parse: (source) => call((api) => api.parse(source)),
    format: (source, mode) => call((api) => api.format(source, mode)),
    rewrite: (source, edit) => call((api) => api.rewrite(source, JSON.stringify(edit))),
    remove: (source, target) => call((api) => api.deleteNode(source, JSON.stringify(target))),
    evaluate: (source, input) => call((api) => api.evalRule(source, typeof input === 'string' ? input : JSON.stringify(input))),
    onCrash: (listener) => {
      crashListeners.add(listener)
      return () => crashListeners.delete(listener)
    },
  }
}

export function flattenAST(root?: AstNode): AstNode[] {
  if (!root) return []
  const out: AstNode[] = []
  const walk = (node: AstNode) => {
    out.push(node)
    node.children?.forEach(walk)
  }
  walk(root)
  return out
}

export function nodeRef(node: AstNode): NodeRef {
  return { id: node.id, start: node.span.start, end: node.span.end }
}
