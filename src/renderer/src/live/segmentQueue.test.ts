import { expect, it } from 'vitest'
import { LiveSegmentQueue } from './segmentQueue'

it('hands over every queued sentence in one read and appends the final remainder', async () => {
  const queue = new LiveSegmentQueue(), reads: string[] = []
  queue.push('Prima frase.'); queue.push('Seconda frase.')
  const iterator = queue[Symbol.asyncIterator]()
  reads.push((await iterator.next()).value)
  const waiting = iterator.next()
  queue.push('Terza.')
  reads.push((await waiting).value)
  queue.finish('Prima frase. Seconda frase. Terza. Quarta.')
  reads.push((await iterator.next()).value)
  expect(await iterator.next()).toEqual({ value: undefined, done: true })
  expect(reads).toEqual(['Prima frase. Seconda frase.', 'Terza.', 'Quarta.'])
  expect(queue.text).toBe('Prima frase. Seconda frase. Terza. Quarta.')
})

it('ignores sentences after close and ends a pending read', async () => {
  const queue = new LiveSegmentQueue()
  const pending = queue[Symbol.asyncIterator]().next()
  queue.close(); queue.push('Tardiva.')
  expect(await pending).toEqual({ value: undefined, done: true })
  expect(queue.text).toBe('')
})
