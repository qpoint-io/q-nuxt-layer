// Ported from ../rulekit demo/src/lib/complete.ts at e463bae (rulekit v2, 2026-11-12) for design c165 Phase 0,
// as it is: the code is Kamal's and unchanged; only the import of the engine's types now reads ./engine
// (the demo's ./rulekit). It holds completion at the caret: fields at the start of an expression, operators after a field, and/or after a value, a value from the record after an operator. Phase 1 feeds it the context's catalog in place of inputFields().
// Re-port at each bump of design's app/rulekit/wasm/SOURCE.json and diff against the demo: design's scripts/c165-rulekit-check.mts
// fails when the two drift.

/** One suggestion; `label` is inserted, `detail` is shown dimmed beside it. */
export type CompletionItem = {
  label: string
  detail?: string
  kind: "field" | "operator" | "keyword" | "value"
}

/** Suggestions for the text between `from` and the caret. */
export type Completion = { from: number; items: CompletionItem[] }

export type InputField = { path: string; detail: string }

/** Every dotted path in a JSON document, with a short description of its value. */
export function inputFields(json: string): InputField[] {
  let root: unknown
  try {
    root = JSON.parse(json)
  } catch {
    return []
  }
  const out: InputField[] = []
  const walk = (value: unknown, path: string) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        // Rulekit paths are dotted identifiers; other keys can't be referenced this way.
        if (/^[A-Za-z_]\w*$/.test(key))
          walk(child, path ? `${path}.${key}` : key)
      }
      return
    }
    const detail = Array.isArray(value) ? "list" : JSON.stringify(value)
    out.push({
      path,
      detail: detail.length > 24 ? `${detail.slice(0, 23)}…` : detail,
    })
  }
  walk(root, "")
  return out
}

const OPERATORS: CompletionItem[] = [
  { label: "==", detail: "equals", kind: "operator" },
  { label: "!=", detail: "not equal", kind: "operator" },
  { label: "in", detail: "in list or CIDR", kind: "operator" },
  { label: "??", detail: "default when missing or null", kind: "operator" },
  { label: "not in", kind: "operator" },
  { label: "contains", kind: "operator" },
  { label: "not contains", kind: "operator" },
  { label: "=~", detail: "matches regex", kind: "operator" },
  { label: ">", kind: "operator" },
  { label: ">=", kind: "operator" },
  { label: "<", kind: "operator" },
  { label: "<=", kind: "operator" },
  { label: "matches", detail: "same as =~", kind: "operator" },
  { label: "not matches", kind: "operator" },
  { label: "eq", detail: "same as ==", kind: "operator" },
  { label: "ne", detail: "same as !=", kind: "operator" },
  { label: "gt", detail: "same as >", kind: "operator" },
  { label: "ge", detail: "same as >=", kind: "operator" },
  { label: "lt", detail: "same as <", kind: "operator" },
  { label: "le", detail: "same as <=", kind: "operator" },
]

const LOGIC: CompletionItem[] = [
  { label: "and", kind: "keyword" },
  { label: "or", kind: "keyword" },
]

const KEYWORDS = new Set([
  "and",
  "or",
  "not",
  "in",
  "contains",
  "matches",
  "eq",
  "ne",
  "gt",
  "ge",
  "lt",
  "le",
  "true",
  "false",
])

type Bracket = "call" | "paren" | "list" | "object"

/**
 * The innermost bracket still open at the end of `text`: a call's
 * parenthesis (the caret sits directly in an argument list), a plain
 * parenthesis, a list, or an object.
 */
function innermostBracket(text: string): Bracket | undefined {
  const open: Bracket[] = []
  // Strings, comments, and regex literals are skipped so their brackets don't count.
  const re =
    /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|\/(?:[^/\\\n]|\\.)*\/|[()[\]{}]/g
  for (const m of text.matchAll(re)) {
    if (m[0] === "(") {
      const word = /([A-Za-z_][\w.]*)\s*$/.exec(text.slice(0, m.index))?.[1]
      open.push(
        word !== undefined && !KEYWORDS.has(word.toLowerCase())
          ? "call"
          : "paren"
      )
    } else if (m[0] === "[") {
      open.push("list")
    } else if (m[0] === "{") {
      open.push("object")
    } else if (m[0] === ")" || m[0] === "]" || m[0] === "}") {
      open.pop()
    }
  }
  return open.at(-1)
}

/** `text` ends where an object value starts: after a key and its `:`. */
const OBJECT_VALUE_AT_END = /["'`]\s*:$/

/** `text` ends where a call argument starts, followed by a plain name: `f(a, na`. */
const ARG_NAME_AT_END = /[(,]\s*[A-Za-z_]\w*$/
/** `text` ends with `name=` as a call argument: `f(a, name=`. */
const ARG_NAME_ASSIGN_AT_END = /[(,]\s*[A-Za-z_]\w*\s*=$/
/** What follows a name being typed when it is assigned: `=` but not `==` or `=~`. */
const ASSIGN_AFTER = /^\w*\s*=(?![=~])/

/**
 * What to suggest at `caret` in rule `source`: fields at the start of an
 * expression, operators after a field, and/or after a value.
 */
export function completeRule(
  source: string,
  caret: number,
  fields: InputField[]
): Completion | undefined {
  const before = source.slice(0, caret)
  // Inside a comment or an unterminated string: nothing to suggest.
  const line = before.slice(before.lastIndexOf("\n") + 1)
  if (line.includes("--") || (before.match(/"/g)?.length ?? 0) % 2 === 1)
    return undefined

  const prefix = /[A-Za-z_][\w.]*$|[=!<>~?]+$/.exec(before)?.[0] ?? ""
  // With nothing typed yet, only offer the next token after a space: closing
  // a string or list shouldn't pop a menu.
  if (!prefix && !/(^|\s)$/.test(before)) return undefined
  const from = caret - prefix.length
  const prev = before.slice(0, from).trimEnd()
  const lastWord = /([A-Za-z_][\w.]*)$/.exec(prev)?.[1]

  const bracket = innermostBracket(prev)
  // Directly in a call's argument list, the identifier before a single `=` is
  // a parameter name, not a field: nothing to suggest for it.
  const namePrefix =
    prefix === "="
      ? ARG_NAME_AT_END.test(prev)
      : /^[A-Za-z_]\w*$/.test(prefix) &&
        /[(,]$/.test(prev) &&
        ASSIGN_AFTER.test(source.slice(caret))
  if (namePrefix && bracket === "call") return undefined
  // After `name=` a value starts, like at the start of any expression.
  const afterName = ARG_NAME_ASSIGN_AT_END.test(prev) && bracket === "call"
  // Inside an object only a value after `key:` takes a suggestion: a key is a
  // quoted string, and a finished value is followed by `,` or `}`, not an operator.
  const objectValue = bracket === "object" && OBJECT_VALUE_AT_END.test(prev)
  if (bracket === "object" && !objectValue) return undefined

  const fieldItems = fields.map((f): CompletionItem => ({
    label: f.path,
    detail: f.detail,
    kind: "field",
  }))
  let pool: CompletionItem[]
  if (objectValue) {
    pool = fieldItems
  } else if (lastWord && !KEYWORDS.has(lastWord.toLowerCase())) {
    pool = OPERATORS
  } else if (/(["\])}/\d]|\btrue|\bfalse)$/.test(prev)) {
    pool = LOGIC
  } else if (
    !afterName &&
    /[=!<>~?]$|\b(in|contains|matches|eq|ne|gt|ge|lt|le)$/i.test(prev)
  ) {
    // A value goes here: offer what the input currently has for this field.
    const field =
      /([A-Za-z_][\w.]*)\s*(==|!=|>=|<=|\?\?|>|<|\b(?:contains|eq|ne|gt|ge|lt|le))$/i.exec(
        prev
      )?.[1]
    const current = fields.find((f) => f.path === field)
    if (!current || current.detail === "list" || current.detail.endsWith("…"))
      return undefined
    pool = [{ label: current.detail, detail: "in the input", kind: "value" }]
  } else {
    pool = [...fieldItems, { label: "not", kind: "keyword" }]
  }

  const p = prefix.toLowerCase()
  const items = [
    ...pool.filter((item) => item.label.toLowerCase().startsWith(p)),
    ...(p
      ? pool.filter(
          (item) =>
            !item.label.toLowerCase().startsWith(p) &&
            item.label.toLowerCase().includes(p)
        )
      : []),
  ].filter((item) => item.label !== prefix)
  return items.length ? { from, items: items.slice(0, 8) } : undefined
}
