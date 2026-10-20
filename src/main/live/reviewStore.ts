import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { parseReviewSession, type ReviewSession } from '../../shared/s2sReview'

export class ReviewStore {
  private writes: Promise<unknown> = Promise.resolve()
  constructor(private readonly path: string) {}
  async read(): Promise<ReviewSession | null> {
    await this.writes.catch(() => undefined)
    try { return parseReviewSession(JSON.parse(await readFile(this.path, 'utf8'))) }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw new Error('Sessione S2S non leggibile: il file originale è conservato. Esporta i dati prima di sostituirlo.', { cause: error }) }
  }
  save(value: unknown): Promise<void> {
    const next = parseReviewSession(value)
    const operation = this.writes.catch(() => undefined).then(async () => {
      await mkdir(dirname(this.path), { recursive: true })
      const temporary = `${this.path}.${randomUUID()}.tmp`
      try { await writeFile(temporary, JSON.stringify(next), { mode: 0o600 }); await rename(temporary, this.path) }
      finally { await rm(temporary, { force: true }).catch(() => undefined) }
    })
    this.writes = operation; return operation
  }
}
