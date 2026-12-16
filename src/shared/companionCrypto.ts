export function randomHex(size = 32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(size)), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function companionCipher(secret: string, room: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw new Error('Chiave Companion non valida.')
  const bytes = Uint8Array.from(secret.match(/../g)!, value => parseInt(value, 16))
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
  const encoder = new TextEncoder()
  const context = (channel: string) => encoder.encode(`neb-companion-v1:${room}:${channel}`)
  return {
    async seal(value: unknown, channel: string): Promise<string> {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context(channel) }, key,
        encoder.encode(JSON.stringify(value)))
      const result = new Uint8Array(12 + data.byteLength)
      result.set(iv)
      result.set(new Uint8Array(data), 12)
      let binary = ''
      for (const byte of result) binary += String.fromCharCode(byte)
      return btoa(binary)
    },
    async open(envelope: string, channel: string): Promise<unknown> {
      const bytes = Uint8Array.from(atob(envelope), value => value.charCodeAt(0))
      const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: context(channel) },
        key, bytes.subarray(12))
      return JSON.parse(new TextDecoder().decode(data))
    }
  }
}