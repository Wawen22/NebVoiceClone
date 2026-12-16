import { createHash, timingSafeEqual } from 'node:crypto'
import { get, put } from '@vercel/blob'

const digest = value => createHash('sha256').update(value).digest()
const options = { access: 'private' }
const pathname = 'probe.json'
const duration = 5 * 60 * 1000

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store')
  const secret = process.env.NEB_PROBE_KEY?.trim()
  const supplied = request.headers.authorization ?? ''
  if (!secret || !timingSafeEqual(digest(supplied), digest(`Bearer ${secret}`))) {
    return response.status(401).json({ error: 'Codice non valido.' })
  }
  const action = request.method === 'GET' ? 'status' : request.method === 'POST' ? request.body?.action : null
  if (!['status', 'ping', 'pong'].includes(action)) return response.status(400).json({ error: 'Comando non valido.' })
  try {
    const blob = await get(pathname, { ...options, useCache: false })
    const previous = blob?.stream ? await new Response(blob.stream).json() : null
    const now = Date.now()
    const active = previous?.expiresAt > now ? previous : null
    if (action === 'status') return response.status(200).json({ state: active?.state ?? 'idle' })
    if (action === 'pong' && active?.state !== 'ping') return response.status(409).json({ error: 'Invia prima Ping dal PC.' })
    if (action === 'ping' && active?.state === 'ping') return response.status(200).json({ state: 'ping' })
    const next = { state: action, expiresAt: action === 'ping' ? now + duration : active.expiresAt }
    await put(pathname, JSON.stringify(next), {
      ...options, contentType: 'application/json', ttlDays: 1,
      ...(blob ? { allowOverwrite: true, ifMatch: blob.blob.etag } : {})
    })
    return response.status(200).json({ state: next.state })
  } catch (error) {
    if (error.name === 'BlobPreconditionFailedError' || error.name === 'BlobAlreadyExistsError') {
      return response.status(409).json({ error: 'Stato cambiato. Riprova.' })
    }
    return response.status(503).json({ error: 'Relay non disponibile.' })
  }
}