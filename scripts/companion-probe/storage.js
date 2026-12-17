import { Redis } from '@upstash/redis'

let client
function redis() {
  client ??= Redis.fromEnv({ automaticDeserialization: false, retry: false, enableAutoPipelining: false })
  return client
}

export class Conflict extends Error {}

export async function load(key) {
  const raw = await redis().get(key)
  return { raw, state: raw === null ? null : JSON.parse(raw) }
}

const replace = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  if ARGV[2] == '' then return redis.call('DEL', KEYS[1]) end
  redis.call('SET', KEYS[1], ARGV[2], 'PXAT', ARGV[3])
  return 1
`

export async function save(key, raw, state, expiresAt) {
  const next = state === null ? '' : JSON.stringify(state)
  if (raw === null) {
    if (!next || !await redis().set(key, next, { nx: true, pxat: expiresAt })) throw new Conflict()
  } else {
    const changed = await redis().eval(replace, [key], [raw, next, String(expiresAt)])
    if (Number(changed) !== 1) throw new Conflict()
  }
}