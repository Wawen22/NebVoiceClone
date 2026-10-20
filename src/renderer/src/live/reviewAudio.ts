import type { ReviewAudio } from '../../../shared/s2sReview'

export function bytesBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}
export function pcmReviewAudio(frames: Uint8Array[], startMs: number): ReviewAudio {
  const length = frames.reduce((n, f) => n + f.length, 0), wav = new Uint8Array(44 + length), view = new DataView(wav.buffer)
  const ascii = (offset: number, s: string) => { for (let i = 0; i < s.length; i++) wav[offset + i] = s.charCodeAt(i) }
  ascii(0, 'RIFF'); view.setUint32(4, 36 + length, true); ascii(8, 'WAVEfmt '); view.setUint32(16, 16, true)
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 16000, true); view.setUint32(28, 32000, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); ascii(36, 'data'); view.setUint32(40, length, true)
  let offset = 44; for (const frame of frames) { wav.set(frame, offset); offset += frame.length }
  return { id: crypto.randomUUID(), name: `Cattura scheda · ${(startMs / 1000).toFixed(1)} s`, format: 'wav', data: bytesBase64(wav), source: 'live', turn: null, startMs }
}
