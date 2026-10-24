export interface StreamedField { value: string; complete: boolean }
export interface PartialDecision { action?: string; transcript?: StreamedField; text?: StreamedField }

/**
 * Reads the top-level string fields of a JSON object that is still arriving.
 * Accepts the same one-object array wrapper and code fence that the final parser tolerates.
 */
export function partialDecision(buffer: string): PartialDecision {
  const result: PartialDecision = {}
  const start = buffer.search(/[[{]/)
  if (start < 0) return result
  let depth = 0, objectDepth = 0, key: string | null = null, expectingKey = false
  let i = start
  while (i < buffer.length) {
    const char = buffer[i]
    if (char === '{' || char === '[') {
      depth++
      if (char === '{' && !objectDepth) { objectDepth = depth; expectingKey = true }
      i++; continue
    }
    if (char === '}' || char === ']') { if (depth === objectDepth) return result; depth--; i++; continue }
    if (char === ',' && depth === objectDepth) { expectingKey = true; key = null; i++; continue }
    if (char !== '"') { i++; continue }
    const field = readString(buffer, i + 1)
    if (depth === objectDepth && expectingKey) {
      if (!field.complete) return result
      key = field.value; expectingKey = false
    } else if (depth === objectDepth && key) {
      if (key === 'action' && field.complete) result.action = field.value
      if (key === 'transcript' || key === 'text') result[key] = { value: field.value, complete: field.complete }
      key = null
    }
    if (!field.complete) return result
    i = field.end
  }
  return result
}

function readString(buffer: string, from: number): StreamedField & { end: number } {
  let value = ''
  for (let i = from; i < buffer.length; i++) {
    const char = buffer[i]
    if (char === '"') return { value, complete: true, end: i + 1 }
    if (char !== '\\') { value += char; continue }
    const next = buffer[i + 1]
    if (next === undefined) break
    if (next === 'u') {
      const hex = buffer.slice(i + 2, i + 6)
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) break
      value += String.fromCharCode(parseInt(hex, 16)); i += 5; continue
    }
    value += ({ n: '\n', t: '\t', r: '\r', b: '\b', f: '\f' } as Record<string, string>)[next] ?? next
    i++
  }
  return { value, complete: false, end: buffer.length }
}

// Each segment's audio must outlast the synthesis of the next one. A lone "Sì, volentieri!" left a
// silence in which the S2S model took the turn, so a short reaction travels with the sentence after it.
const FIRST_SEGMENT_MIN = 60
const SEGMENT_MIN = 30
const SOFT_BREAK_AFTER = 160
const SOFT_BREAK_MIN = 20

/** Cuts streamed speech into sentences so synthesis can start before the reply is complete. */
export class SentenceSplitter {
  private offset = 0
  take(text: string, final: boolean): string[] {
    const segments: string[] = []
    while (this.offset < text.length) {
      const rest = text.slice(this.offset)
      const end = this.boundary(rest, segments.length === 0 && this.offset === 0 ? FIRST_SEGMENT_MIN : SEGMENT_MIN)
      if (end < 0) break
      const segment = rest.slice(0, end).trim()
      this.offset += end
      if (segment) segments.push(segment)
    }
    if (final) {
      const rest = text.slice(this.offset).trim()
      this.offset = text.length
      if (rest) segments.push(rest)
    }
    return segments
  }

  private boundary(text: string, minimum: number): number {
    const sentence = /[.!?…؟]+["'”»)]*(?=\s)|\n+/g
    for (let match = sentence.exec(text); match; match = sentence.exec(text)) {
      const end = match.index + match[0].length
      if (text.slice(0, end).trim().length >= minimum) return end
    }
    // A long clause without a full stop still yields at its last pause.
    if (text.length > SOFT_BREAK_AFTER) {
      const pause = Math.max(text.lastIndexOf(', '), text.lastIndexOf('; '), text.lastIndexOf(': '))
      if (pause >= SOFT_BREAK_MIN) return pause + 1
    }
    return -1
  }
}

export interface StreamedCompletion {
  id?: unknown
  error?: unknown
  choices: { finish_reason?: string; error?: unknown; message: { content: string } }[]
  usage?: { cost?: unknown; completion_tokens?: unknown }
}

/** Collects an OpenRouter chat-completions SSE body into the non-streaming result shape. */
export async function readCompletionStream(body: ReadableStream<Uint8Array>, onContent: (content: string) => void): Promise<StreamedCompletion> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const result: StreamedCompletion = { choices: [{ message: { content: '' } }] }
  const choice = result.choices[0]
  let pending = ''
  const line = (raw: string): boolean => {
    const value = raw.trim()
    if (!value.startsWith('data:')) return false
    const data = value.slice(5).trim()
    if (data === '[DONE]') return true
    let chunk: { id?: unknown; error?: unknown; usage?: StreamedCompletion['usage']; choices?: { delta?: { content?: unknown }; finish_reason?: string | null; error?: unknown }[] }
    try { chunk = JSON.parse(data) } catch { return false }
    if (chunk.id !== undefined) result.id = chunk.id
    if (chunk.error) result.error = chunk.error
    if (chunk.usage) result.usage = chunk.usage
    const delta = chunk.choices?.[0]
    if (delta?.error) choice.error = delta.error
    if (delta?.finish_reason) choice.finish_reason = delta.finish_reason
    if (typeof delta?.delta?.content === 'string' && delta.delta.content) {
      choice.message.content += delta.delta.content
      onContent(choice.message.content)
    }
    return false
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      pending += decoder.decode(value, { stream: true })
      let newline = pending.indexOf('\n')
      while (newline >= 0) {
        if (line(pending.slice(0, newline))) return result
        pending = pending.slice(newline + 1)
        newline = pending.indexOf('\n')
      }
    }
    line(pending)
    return result
  } finally { void reader.cancel().catch(() => undefined) }
}
