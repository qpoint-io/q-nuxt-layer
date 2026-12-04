// Ported from ../rulekit demo/src/lib/source-map.ts at e463bae (rulekit v2, 2026-11-12) for design c165 Phase 0,
// as it is: the code is Kamal's and unchanged; only the import of the engine's types now reads ./engine
// (the demo's ./rulekit). It holds UTF-8 byte offsets (rulekit's spans) to UTF-16 code units (the DOM's), free for ASCII.
// Re-port at each bump of design's app/rulekit/wasm/SOURCE.json and diff against the demo: design's scripts/c165-rulekit-check.mts
// fails when the two drift.

// Rulekit spans are UTF-8 byte offsets; the DOM speaks UTF-16 code units.
// For ASCII sources both are identical, so the common case is free.

export type OffsetMap = {
  toUtf16(byte: number): number
  toByte(utf16: number): number
}

const identity: OffsetMap = { toUtf16: (b) => b, toByte: (u) => u }

export function offsetMap(source: string): OffsetMap {
  // eslint-disable-next-line no-control-regex
  if (/^[\x00-\x7f]*$/.test(source)) return identity

  // byteAt[i] = UTF-8 offset where UTF-16 unit i starts.
  const byteAt = new Uint32Array(source.length + 1)
  let byte = 0
  for (let i = 0; i < source.length; i++) {
    byteAt[i] = byte
    const code = source.charCodeAt(i)
    if (code < 0x80) byte += 1
    else if (code < 0x800) byte += 2
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < source.length) {
      byteAt[++i] = byte
      byte += 4
    } else byte += 3
  }
  byteAt[source.length] = byte

  return {
    toByte: (u) => byteAt[Math.max(0, Math.min(u, source.length))],
    toUtf16: (b) => {
      let lo = 0
      let hi = source.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (byteAt[mid] < b) lo = mid + 1
        else hi = mid
      }
      return lo
    },
  }
}
