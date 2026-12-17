import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import test from 'node:test'
import companion from './api/companion.js'
import probe from './api/probe.js'
import { load, save, Conflict } from './storage.js'

const key = () => randomBytes(32).toString('hex')
const hash = value => createHash('sha256').update(value).digest('hex')

test('Redis relay preserves pairing, commands, expiry and conditional writes', async context => {
  const records = new Map()
  const host = key(), desktop = key(), invite = key(), phone = key()
  const room = key().slice(0, 32)
  Object.assign(process.env, {
    UPSTASH_REDIS_REST_URL: 'https://test.invalid', UPSTASH_REDIS_REST_TOKEN: 'fixture',
    NEB_COMPANION_HOST_KEY: host, NEB_PROBE_KEY: host
  })
  context.mock.method(globalThis, 'fetch', async (_url, options) => {
    const [command, ...args] = JSON.parse(options.body)
    if (command === 'get') return Response.json({ result: records.get(args[0])?.value ?? null })
    if (command === 'set') {
      assert.ok(args.includes('nx'))
      if (records.has(args[0])) return Response.json({ result: null })
      records.set(args[0], { value: args[1], until: Number(args[args.indexOf('pxat') + 1]) })
      return Response.json({ result: 'OK' })
    }
    assert.equal(command, 'eval')
    const [, , name, old, value, until] = args
    if (records.get(name)?.value !== old) return Response.json({ result: 0 })
    if (value) records.set(name, { value, until: Number(until) })
    else records.delete(name)
    return Response.json({ result: 1 })
  })
  async function call(action, secret, fields = {}, expected = 200, handler = companion) {
    let status
    const data = await handler({ method: 'POST', headers: { authorization: `Bearer ${secret}` }, body: { action, room, ...fields } }, {
      setHeader() {}, status(code) { status = code; return this }, json(value) { return value }
    })
    assert.equal(status, expected, action)
    return data
  }
  const name = `neb:companion:${room}`
  await call('create', host, { desktop: hash(desktop), invite: hash(invite) }, 201)
  const initial = await load(name)
  assert.equal(records.get(name).until, initial.state.inviteUntil)
  await call('join', invite, { phone: hash(phone) })
  assert.equal(records.get(name).until, initial.state.until)
  await assert.rejects(save(name, initial.raw, initial.state, initial.state.until), Conflict)
  await call('join', invite, { phone: hash(key()) }, 410)
  const payload = randomBytes(96).toString('base64'), id = key().slice(0, 32)
  await call('desktop', desktop, { payload })
  assert.equal((await call('phone', phone)).payload, payload)
  await call('phone', phone, { id, payload })
  assert.equal((await call('desktop', desktop)).command.id, id)
  await call('desktop', desktop, { ack: id })
  assert.equal((await call('desktop', desktop)).command, undefined)
  await call('close', desktop)
  await call('phone', phone, {}, 410)
  for (const action of ['ping', 'pong']) assert.equal((await call(action, host, {}, 200, probe)).state, action)
})