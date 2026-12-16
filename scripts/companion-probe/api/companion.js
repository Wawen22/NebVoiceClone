import { createHash, timingSafeEqual } from 'node:crypto'
import { del, get, put } from '@vercel/blob'

const hash = value => createHash('sha256').update(value).digest('hex')
const equals = (first, second) => typeof first === 'string' && typeof second === 'string' &&
  first.length === second.length && timingSafeEqual(Buffer.from(first), Buffer.from(second))
const token = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const encrypted = (value, max) => typeof value === 'string' && value.length >= 40 &&
  value.length <= max && /^[A-Za-z0-9+/]+={0,2}$/.test(value)
const options = { access: 'private' }

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store')
  const reply = (status, payload) => response.status(status).json(payload)
  const secret = request.headers.authorization?.slice(7)
  const body = request.body
  if (request.method !== 'POST' || !body || !/^[a-f0-9]{32}$/.test(body.room) ||
      !request.headers.authorization?.startsWith('Bearer ') || !token(secret)) return reply(400, {})
  const { action, room, payload } = body
  const owner = process.env.NEB_COMPANION_HOST_KEY?.trim()
  if (action === 'create' && (!token(owner) || !equals(secret, owner) || !token(body.desktop) || !token(body.invite))) {
    return reply(403, {})
  }
  const pathname = `companion/${room}.json`
  try {
    const now = Date.now()
    if (action === 'create') {
      await put(pathname, JSON.stringify({ desktop: body.desktop, invite: body.invite, inviteUntil: now + 300_000,
        until: now + 12 * 60 * 60_000, onlineAt: now }), { ...options, ttlDays: 1 })
      return reply(201, {})
    }
    const blob = await get(pathname, { ...options, useCache: false, headers: { 'Accept-Encoding': 'identity' } })
    if (!blob?.stream) return reply(410, {})
    const state = await new Response(blob.stream).json()
    if (state.until <= now) return reply(410, {})
    const verifier = hash(secret)
    const desktop = equals(verifier, state.desktop)
    const phone = equals(verifier, state.phone)
    const save = async () => put(pathname, JSON.stringify(state), { ...options, ttlDays: 1,
      allowOverwrite: true, ifMatch: blob.blob.etag })
    if (action === 'join') {
      if (phone) return reply(200, {})
      if (state.phone || state.inviteUntil <= now || !token(body.phone) || !equals(verifier, state.invite)) return reply(410, {})
      state.phone = body.phone
      delete state.invite
      await save()
      return reply(200, {})
    }
    if (!desktop && !phone) return reply(403, {})
    if (desktop && action === 'close') {
      await del(pathname, options)
      return reply(200, {})
    }
    if (desktop && action === 'desktop') {
      if (payload !== undefined && !encrypted(payload, 512_000)) return reply(400, {})
      const command = state.command?.until > now ? state.command : undefined
      if (payload || now - state.onlineAt >= 10_000 || (command && body.ack === command.id)) {
        if (payload) state.payload = payload
        if (command && body.ack === command.id) delete state.command
        state.onlineAt = now
        await save()
      }
      return reply(200, { paired: !!state.phone, command: body.ack === command?.id ? undefined : command })
    }
    if (phone && action === 'phone') {
      if (payload !== undefined) {
        if (!encrypted(payload, 24_000) || typeof body.id !== 'string' || !/^[a-f0-9]{32}$/.test(body.id)) return reply(400, {})
        if (state.onlineAt < now - 25_000 || state.command?.until > now) return reply(409, {})
        state.command = { id: body.id, payload, until: now + 15_000 }
        await save()
      }
      return reply(200, { online: state.onlineAt >= now - 25_000, payload: state.payload })
    }
    return reply(403, {})
  } catch (error) {
    const kind = error?.constructor?.name
    if (['BlobPreconditionFailedError', 'BlobAlreadyExistsError'].includes(kind)) return reply(409, {})
    console.error('Companion storage failure', kind)
    return reply(503, {})
  }
}