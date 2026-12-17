import { createHash, timingSafeEqual } from 'node:crypto'
import { Conflict, load, save } from '../storage.js'

const digest = value => createHash('sha256').update(value).digest()
const key = 'neb:probe'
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
    const { raw, state: previous } = await load(key)
    const now = Date.now()
    const active = previous?.expiresAt > now ? previous : null
    if (action === 'status') return response.status(200).json({ state: active?.state ?? 'idle' })
    if (action === 'pong' && active?.state !== 'ping') return response.status(409).json({ error: 'Invia prima Ping dal PC.' })
    if (action === 'ping' && active?.state === 'ping') return response.status(200).json({ state: 'ping' })
    const next = { state: action, expiresAt: action === 'ping' ? now + duration : active.expiresAt }
    await save(key, raw, next, next.expiresAt)
    return response.status(200).json({ state: next.state })
  } catch (error) {
    if (error instanceof Conflict) {
      return response.status(409).json({ error: 'Stato cambiato. Riprova.' })
    }
    return response.status(503).json({ error: 'Relay non disponibile.' })
  }
}