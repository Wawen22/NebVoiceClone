/** Rough speaking time shown in the Console: about 2.5 words per second. */
export function estimateSpeechSeconds(text: string): number {
  const trimmed = text.trim()
  return trimmed ? Math.max(1, Math.ceil(trimmed.split(/\s+/).length / 2.5)) : 0
}

const PART_MAX_CHARS = 1200

/**
 * Splits a long script into consecutive synthesis requests at paragraph breaks,
 * then at sentence ends, so very long texts neither drift nor hit output limits.
 */
export function speechParts(text: string, maxChars = PART_MAX_CHARS): string[] {
  const trimmed = text.trim()
  if (trimmed.length <= maxChars) return trimmed ? [trimmed] : []
  const pieces = trimmed.split(/\n\s*\n/).map(paragraph => paragraph.trim()).filter(Boolean)
    .flatMap(paragraph => paragraph.length <= maxChars ? [paragraph] : group(sentences(paragraph), maxChars, ' '))
  return group(pieces, maxChars, '\n\n')
}

function sentences(paragraph: string): string[] {
  return (paragraph.match(/[^.!?…]+(?:[.!?…]+["'”»)]*|$)\s*/g) ?? [paragraph]).map(sentence => sentence.trim()).filter(Boolean)
}

function group(items: string[], maxChars: number, separator: string): string[] {
  const parts: string[] = []
  for (const item of items) {
    const last = parts.at(-1)
    if (last !== undefined && last.length + separator.length + item.length <= maxChars) parts[parts.length - 1] = last + separator + item
    else parts.push(item)
  }
  return parts
}
