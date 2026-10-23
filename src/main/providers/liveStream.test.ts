import { expect, it } from 'vitest'
import { SentenceSplitter, partialDecision, readCompletionStream } from './liveStream'

it('reads top-level fields of an incomplete decision, including escapes', () => {
  expect(partialDecision('{"action":"speak","transcript":"Come stai?","text":"Bene, \\"grazie\\".\\nE tu')).toEqual({
    action: 'speak', transcript: { value: 'Come stai?', complete: true }, text: { value: 'Bene, "grazie".\nE tu', complete: false }
  })
  expect(partialDecision('{"action":"spe')).toEqual({})
  expect(partialDecision('{"action":"speak","text":"Ciao\\u00')).toMatchObject({ text: { value: 'Ciao', complete: false } })
})

it('accepts the one-object array wrapper and code fence, and ignores nested strings', () => {
  expect(partialDecision('```json\n[{"action":"wait","text":""}]')).toEqual({ action: 'wait', text: { value: '', complete: true } })
  expect(partialDecision('{"meta":{"text":"no"},"text":"sì"}')).toEqual({ text: { value: 'sì', complete: true } })
  expect(partialDecision('{"transcript":"dice \\"text\\": \\"x\\"","text":"ok"}')).toMatchObject({ text: { value: 'ok', complete: true } })
})

it('waits for a reasonably long first sentence, then cuts at every sentence end', () => {
  const splitter = new SentenceSplitter()
  expect(splitter.take('Sì. ', false)).toEqual([])
  expect(splitter.take('Sì. Partirei dai log, sempre. Poi', false)).toEqual(['Sì. Partirei dai log, sempre.'])
  expect(splitter.take('Sì. Partirei dai log, sempre. Poi controllerei 3.5 volte! Fine', false)).toEqual(['Poi controllerei 3.5 volte!'])
  expect(splitter.take('Sì. Partirei dai log, sempre. Poi controllerei 3.5 volte! Fine', true)).toEqual(['Fine'])
})

it('breaks a long clause without a full stop at its last pause', () => {
  const splitter = new SentenceSplitter()
  const clause = 'Secondo me la cosa importante è capire il contesto, '.repeat(4)
  const [segment] = splitter.take(clause + 'poi', false)
  expect(segment.endsWith(',')).toBe(true)
  expect(segment.length).toBeGreaterThan(150)
})

it('collects SSE chunks split across reads, skipping comments, with the usage frame', async () => {
  const lines = [': OPENROUTER PROCESSING\n', 'data: {"id":"gen-1","choices":[{"delta":{"content":"{\\"act"}}]}\n', 'data: {"choices":[{"delta":{"content":"ion\\":\\"wait\\"}"},"finish_reason":"stop"}]}\n',
    'data: {"choices":[{"delta":{"content":""},"finish_reason":"stop"}],"usage":{"cost":0.003,"completion_tokens":7}}\n', 'data: [DONE]\n']
  const text = lines.join('')
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({ start(controller) { for (let i = 0; i < text.length; i += 17) controller.enqueue(encoder.encode(text.slice(i, i + 17))); controller.close() } })
  const seen: string[] = []
  const result = await readCompletionStream(body, (content) => seen.push(content))
  expect(result).toEqual({ id: 'gen-1', usage: { cost: 0.003, completion_tokens: 7 }, choices: [{ finish_reason: 'stop', message: { content: '{"action":"wait"}' } }] })
  expect(seen).toEqual(['{"act', '{"action":"wait"}'])
})

it('sends a short opening reaction to the voice on its own', () => {
  expect(new SentenceSplitter().take('Cosa?! Il modulo cargo con i pasti', false)).toEqual(['Cosa?!'])
  expect(new SentenceSplitter().take('Ah, ok. Allora', false)).toEqual(['Ah, ok.'])
})
