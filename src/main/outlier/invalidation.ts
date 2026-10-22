/** Why the extension reported that the associated tab changed. */
export type InvalidationReason = 'focus' | 'url' | 'field' | 'navigation' | 'closed' | 'destination'

const reasons: readonly InvalidationReason[] = ['focus', 'url', 'field', 'navigation', 'closed']

/** Older extensions send no reason or `destination`; both keep the previous full detach. */
export function parseInvalidationReason(value: unknown): InvalidationReason {
  return reasons.find((reason) => reason === value) ?? 'destination'
}

export function insertionInvalidationMessage(reason: InvalidationReason): string {
  if (reason === 'url') return 'Indirizzo della pagina cambiato. Verifica il testo parziale.'
  if (reason === 'field') return 'Campo Rationale sostituito. Verifica il testo parziale.'
  if (reason === 'navigation') return 'Scheda ricaricata o pagina cambiata. Verifica il testo parziale.'
  if (reason === 'closed') return 'Scheda chiusa. Verifica il testo parziale.'
  return 'Scheda, focus o campo cambiato. Verifica il testo parziale.'
}

/** Audio capture belongs to the tab's document, so only leaving that document ends it. */
export function audioDetachMessage(reason: InvalidationReason): string | null {
  if (reason === 'navigation') return 'Scheda ricaricata o pagina cambiata: premi di nuovo Collega e Ascolta questa scheda.'
  if (reason === 'closed') return 'Scheda chiusa: collega una scheda dal popup NEB.'
  if (reason === 'destination') return 'Scheda o destinazione cambiata.'
  return null
}
