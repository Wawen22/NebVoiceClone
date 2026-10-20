import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ReviewStore } from './reviewStore'
import { newReviewSession } from '../../shared/s2sReview'

it('serializes saves, restores evidence and preserves corrupt originals', async () => {
  const dir = await mkdtemp(join(tmpdir(), 's2s-review-')), path = join(dir, 'session.json'), store = new ReviewStore(path)
  try {
    expect(await store.read()).toBeNull()
    const s = newReviewSession(); s.notes = 'Appunti iniziali'
    await Promise.all([store.save(s), store.save({ ...s, notes: 'Appunti finali' })])
    expect((await store.read())?.notes).toBe('Appunti finali')
    await writeFile(path, 'corrupt')
    await expect(store.read()).rejects.toThrow('originale è conservato')
    expect(await readFile(path, 'utf8')).toBe('corrupt')
  } finally { await rm(dir, { force: true, recursive: true }) }
})
