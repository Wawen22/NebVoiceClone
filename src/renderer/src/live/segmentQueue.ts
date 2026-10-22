/**
 * Sentences of a reply that is still being written. Each read takes every queued
 * sentence at once, so later synthesis requests grow and keep a natural prosody.
 */
export class LiveSegmentQueue implements AsyncIterable<string> {
  text = ''
  private queued: string[] = []
  private waiting: ((result: IteratorResult<string>) => void) | null = null
  private closed = false

  push(segment: string): void {
    const value = segment.trim()
    if (this.closed || !value) return
    this.text = this.text ? `${this.text} ${value}` : value
    if (this.waiting) { const resolve = this.waiting; this.waiting = null; resolve({ value, done: false }) }
    else this.queued.push(value)
  }

  /** Adds whatever the final reply holds beyond the streamed sentences, then ends the queue. */
  finish(final: string): void {
    const value = final.trim()
    if (value.startsWith(this.text)) this.push(value.slice(this.text.length))
    this.close()
  }

  close(): void {
    this.closed = true
    if (this.waiting) { const resolve = this.waiting; this.waiting = null; resolve({ value: undefined, done: true }) }
  }

  [Symbol.asyncIterator](): AsyncIterator<string> {
    return {
      next: () => {
        if (this.queued.length) return Promise.resolve({ value: this.queued.splice(0).join(' '), done: false })
        if (this.closed) return Promise.resolve({ value: undefined, done: true })
        return new Promise((resolve) => { this.waiting = resolve })
      }
    }
  }
}
